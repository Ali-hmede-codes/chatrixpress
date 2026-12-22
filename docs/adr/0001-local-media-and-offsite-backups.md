# ADR-0001: Local media storage on the VPS with mandatory off-site backups

- **Status:** Accepted
- **Date:** 18 Dec 2026
- **Decision owners:** Project owner (media storage change), build team
- **Supersedes:** Original brief's Contabo Object Storage + Payload S3 adapter plan
- **Related docs:** [`10-media-storage.md`](../10-media-storage.md), [`13-deployment-and-operations.md`](../13-deployment-and-operations.md), [`09-caching-and-performance.md`](../09-caching-and-performance.md), [`11-security.md`](../11-security.md)

## Context

The original brief placed media in Contabo Object Storage and planned to use Payload's official S3 storage adapter. During planning the owner changed the requirement: v1 media must live on the VPS in local persistent storage, and the S3 adapter is excluded from v1.

Local media changes the risk profile:

- The database and media are now two separate stores on one VPS. A PostgreSQL dump alone no longer captures the full site.
- Losing or destroying the VPS, its disk, or the Docker host would lose all article images unless there is an off-site copy.
- The app container must stay replaceable and stateless. Media therefore cannot live only inside the container's writable layer.
- Contabo VPS snapshots, even if ordered, are not a sufficient or verified off-site backup strategy for v1.

The brief already required nightly database backups and a tested restore. With local media, that requirement must cover media too.

## Decision

1. **Primary media store:** a host bind mount, `/srv/chatrixpress/media`, mounted into the `app` container at `/data/media`. Payload uses this directory as its local upload `staticDir`. The directory is created with the app runtime UID/GID (expected `1001:1001`, verify in the built image) and restrictive permissions (`750` directories, `640` files).
2. **Serving:** Payload serves originals and generated sizes at `/api/media/file/{filename}`. Caddy proxies those requests to the app; it does not mount media directly. Cloudflare caches media and optimized images at the edge. Next/Image uses root-relative media URLs so it optimizes local files internally.
3. **No object-storage adapter:** `@payloadcms/storage-s3` and S3 SDKs are not installed in v1. Object storage is used only by the host backup tooling.
4. **Off-site backup is mandatory:** a host systemd timer runs nightly and:
   - creates a `pg_dump -Fc` custom-format dump from the running `postgres` container;
   - takes one encrypted `restic` snapshot of the dump, its checksum file, and the entire `/srv/chatrixpress/media` directory;
   - pushes it to a private S3-compatible bucket (Contabo Object Storage or Backblaze B2; provider chosen by the owner, verify current compatibility/pricing);
   - applies retention (initial: 14 daily + 4 weekly snapshots) with `restic forget --prune`;
   - reports success to a heartbeat monitor; failure alerts the owner.
5. **Backup credentials stay on the host:** bucket keys and the restic repository password live in root-only `/etc/chatrixpress/backup.env` and `/etc/chatrixpress/restic-password`. They are never passed to the app or Caddy containers. A copy of the restic password is stored off the VPS; without it the backups cannot be decrypted.
6. **Deployment constraint:** local media means v1 runs on one VPS with shared filesystem access. Adding a second app host later requires moving media to shared/object storage first (new ADR).
7. **Migration path:** if the site outgrows one VPS, write an ADR superseding this one, move to object storage with a CDN, preserve URLs or add redirects, update backup procedures, and test restore before cutover.
8. **Replacement rule:** to change a published image, upload a new media record and swap the reference. Replacing file contents under an existing URL can leave Next-optimized and Cloudflare-cached copies stale.

## Consequences

### Positive

- Meets the owner's current requirement; simpler local development and no object-storage adapter configuration.
- Media writes are local disk operations; no bucket credentials in the app container.
- Cloudflare and Next/Image still keep image delivery fast for readers.
- Backup set is matched: one restic snapshot contains both the DB dump and the media tree.

### Negative / risks

- One VPS is a single point of failure for both DB and media; recovery depends on off-site restic backups and a tested restore.
- Media grows the VPS disk. Monitoring and retention are required.
- Nightly RPO up to 24 hours (RPO could be tightened later with WAL archiving, out of scope).
- Running `restic`/`pg_dump` on the host adds host tools and a systemd timer outside Compose (intentionally not a fourth Compose service).
- Adding a second app host requires a storage migration first.
- DB-only backups are now explicitly incomplete and must not be treated as sufficient.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Contabo Object Storage + Payload S3 adapter | Original brief option; owner changed the requirement for v1. Revisit post-launch with a new ADR. |
| Docker named volume for media instead of host bind mount | Less transparent for host-level restic backup and restore; host directory is easy to inspect, back up, and verify permissions. |
| Store media as bytea/base64 in PostgreSQL | Bloats DB and dumps, poor delivery performance, awkward streaming. |
| VPS provider snapshots only | Not off-site, tied to provider account/region, usually whole-disk and costly; does not meet the tested-restore requirement on its own. |
| rclone copy of media + pg_dump | No snapshot/deduplication/encryption by default; restic gives encrypted, deduplicated, versioned snapshots. |
| Media through Caddy static file server | Bypasses Payload access/serving conventions and complicates URL consistency; proxying through app with Cloudflare caching is fast enough for v1. |

## Verification required at build

- Confirm app runtime UID/GID in the built standalone image and create the host directory accordingly.
- Verify Payload upload/local file URL behavior, `modifyResponseHeaders`, `afterRead` relative URL normalization, and sharp validation in the final Alpine container.
- Verify restic version, S3-compatible repository flags for the chosen bucket provider, `restic init`, `backup`, `forget --prune`, `snapshots`, `check`, and `restore`.
- Run the full restore drill in [`13-deployment-and-operations.md`](../13-deployment-and-operations.md) before launch; record results in the launch report.
- Verify `pg_dump` output with `pg_restore --list` and confirm restores include both a DB dump and matching media.

## Follow-up

- Owner: choose backup bucket provider, create private bucket and scoped keys, store restic password off VPS.
- Builder: add backup/restore scripts and timer during the deployment phase; test restore; add disk and heartbeat alerts.
- Revisit only with a new ADR if usage outgrows one VPS or object storage is added.
