# 13 - Deployment, operations, backups, and runbooks

**Status:** Implemented and locally validated for Docker/VPS deployment (23 Dec 2026); host-level provisioning still needs a real VPS run. Off-site backup timer, Cloudflare zone/origin setup, and restore drill remain pending. See [`DEPLOYMENT.md`](../DEPLOYMENT.md) for the operational commands; the rest of this document is the target runbook and includes future hardening steps not yet automated.
**Verify at build/deploy:** Caddy/Compose current syntax, existing nginx conflict handling, Cloudflare Origin CA/IP ranges, restic current commands, bucket provider S3/restic compatibility.

## Implementation notes (23 Dec 2026)

- Files: `backend/Dockerfile` (`runner` and `migrator` targets), `compose.yaml`, optional `compose.nginx.yaml`, `Caddyfile`, `setup.sh`, `update.sh`, and `backend/src/bootstrapAdmin.ts` (`npm run bootstrap:admin`).
- Container base is Node `24.22.3-bookworm-slim`; dependencies use `npm ci` against `backend/package-lock.json`, not pnpm/Alpine. The image build requires no database.
- Compose services are exactly `postgres`, `app`, and `caddy`; `migrator` is a `tools` profile one-off. PostgreSQL 18.7 uses the PG18 volume path `/var/lib/postgresql` (not the old `/var/lib/postgresql/data`).
- Caddy obtains automatic Let's Encrypt certificates from `SITE_DOMAIN`/`ACME_EMAIL` and sets the security headers plus upload body limits. It does not use Cloudflare Origin CA by default.
- `WEB_SERVER_MODE` defaults to `caddy`. `WEB_SERVER_MODE=nginx` keeps an existing host nginx: Caddy is not started, `compose.nginx.yaml` publishes the app only on `127.0.0.1:${APP_HOST_PORT:-4100}`, and setup writes `/srv/chatrixpress/nginx/chatrixpress.conf` plus a CloudPanel Vhost location snippet at `/srv/chatrixpress/nginx/chatrixpress-cloudpanel.locations.conf`. TLS/config remains owned by the existing nginx/CloudPanel installation.
- `setup.sh` installs Docker from the official apt repository, git/curl/openssl/ufw, optionally creates swap on small VPSs, configures UFW, generates `.env` and the root-only `.env`/`bootstrap.env` secrets, builds the images, starts PostgreSQL, migrates, creates the first admin, starts app + Caddy, and checks health/HTTPS.
- `update.sh` refuses dirty tracked files, requires a Git upstream, fetches/merges fast-forward, takes a verified PostgreSQL `pg_dump -Fc` pre-deploy dump, rebuilds images, applies migrations, restarts app (+ Caddy in caddy mode, or the loopback app in nginx mode), waits for `/api/health`, and records the deployed version. It has no automatic Cloudflare purge or image rollback yet.
- An existing nginx/apache host on ports 80/443 is **not** stopped automatically; setup detects the conflict and exits with instructions to stop it or switch to `WEB_SERVER_MODE=nginx`.
- Local pre-deploy dumps are in `/srv/chatrixpress/backups/predeploy/`. This is not the mandatory off-site restic backup/timer described below; that remains required before public launch.

## 1. Target environment

- One Contabo VPS: at least 4 vCPU, 8 GB RAM, Ubuntu LTS (current LTS at build), Europe location.
- SSD/disk sized for OS + images + PostgreSQL + media + logs + local dumps. Media grows; monitor disk.
- Docker Engine + Docker Compose plugin from the official Docker install docs for Ubuntu.
- DNS managed by Cloudflare (free plan), domain proxied (orange cloud).
- Outbound HTTPS allowed for Cloudflare purge API, Let's Encrypt if used, restic bucket, package installs.
- Outbound HTTPS to any host is also needed when webhooks are used.
- Timezone UTC on host; application display timezone from `SITE_TIMEZONE`.

Prepare host basics (verify exact package names): updates, unattended-upgrades, UFW, fail2ban optional, swap 2-4 GB if desired, SSH key login, disable SSH password auth, create a sudo deploy user, Docker install. Do not install Redis, a separate web server, or a control panel.

### Host firewall (minimum)

| Port | Source | Purpose |
| --- | --- | --- |
| 22/tcp | Owner IPs if fixed; otherwise any with key-only SSH + fail2ban | SSH |
| 80/tcp | Any (or Cloudflare IPs if origin locked down) | HTTP redirects / ACME |
| 443/tcp | Any (or Cloudflare IPs if origin locked down) | HTTPS via Caddy |
| Everything else | Deny | PostgreSQL, app port 3000, Docker API never public |

Optional stronger setup: allow 80/443 only from current Cloudflare IP ranges (verify and monitor for changes) so attackers cannot bypass Cloudflare. If you do this, use Cloudflare Origin CA for TLS (no HTTP-01 dependency) and remember load tests from outside the VPS need an allowed path. Record the choice in the ops log.

## 2. Directory layout on the VPS

```text
/srv/chatrixpress/
  app/                         # git clone of the application repository (implementation phase)
  media/                       # host media directory, mounted at /data/media (UID 1001, 750)
  backups/
    db/                        # short-lived local pg_dump custom files
    predeploy/                 # pre-deploy dumps
  .env                         # runtime secrets, 600, never committed
/etc/chatrixpress/
  backup.env                   # root-only backup secrets/config, 600
  restic-password              # root-only, 600; copy also in owner's password manager/offline
  certs/
    origin.pem
    origin-key.pem
/opt/chatrixpress/bin/         # backup.sh, restore helpers, deploy.sh (root/deploy)
```

`install -d -o 1001 -g 1001 -m 750 /srv/chatrixpress/media` after confirming the app image's runtime UID/GID.

## 3. Docker image design

One multi-stage `Dockerfile` producing:

- `runner` target: small Next.js standalone runtime (`chatrixpress-app:<version>`), default for Compose `app`.
- `migrator` target: same source + dependencies, built as a separate one-off image (`chatrixpress-migrator:<version>`) used only to run `pnpm payload migrate`. It is **not** a Compose service and does not run continuously.

### Stages

1. **base:** `node:24.22.3-alpine` (verify current patched 24.22.x-alpine), enable corepack/pnpm version pinned in `packageManager`, set workdir `/app`.
2. **deps:** copy `package.json`, `pnpm-lock.yaml`; `pnpm install --frozen-lockfile`; verify sharp native dependencies on Alpine (build tools if required, then discarded in later stages).
3. **builder:** copy source; set build env/args:
   - `NEXT_PUBLIC_SERVER_URL` (public build arg)
   - `NODE_ENV=production`
   - optionally fake `PAYLOAD_SECRET`/`DATABASE_URI` placeholders if Payload config parsing requires them.
   - Run `pnpm build`. **This must succeed without a reachable database** because all public pages are dynamic (`export const dynamic = 'force-dynamic'` on DB-backed layouts/pages/routes). Verify with `docker build` on a machine with no Postgres. If any page queries DB at build, fail the task and fix the page; do not pass DB secrets to the build.
4. **runner:** `node:24.22.3-alpine`, `NODE_ENV=production`, non-root `nextjs` user (UID/GID 1001), copy from builder:
   - `public/` (if present)
   - `.next/standalone/`
   - `.next/static/`
   - any runtime files required by Payload/Next standalone (verify current Payload deployment docs; may include `.next/server` assets/static already copied as instructed).
   - `EXPOSE 3000`, `CMD ["node", "server.js"]`.
   - Ensure `/data/media` directory exists or is mounted and writable by UID 1001.
5. **migrator:** based on builder/deps; includes source, migration files, and full `node_modules`; `CMD ["pnpm","payload","migrate"]`. Never copy runtime secrets into the image.

### Build arguments and secrets

- Only public values (`NEXT_PUBLIC_SERVER_URL`) are build args. No real `PAYLOAD_SECRET`, DB password, or API token is passed to `docker build`.
- `.dockerignore`: `node_modules`, `.next`, `.git`, `.env*` (keep `.env.example` irrelevant), `media`, `.media`, `backups`, tests artifacts, docs optional, local dumps, certs, keys.
- Image tag with `APP_VERSION` (date + short git SHA) for rollback. Optionally pin base images by digest after verifying updates.

## 4. Docker Compose (three services)

Production `compose.yaml` has exactly `app`, `postgres`, `caddy`. Sketch (verify current Compose spec; do not add `version:`):

```yaml
name: chatrixpress

x-logging: &default-logging
  driver: json-file
  options:
    max-size: "10m"
    max-file: "5"

services:
  postgres:
    image: postgres:18.7-alpine
    restart: unless-stopped
    env_file: .env
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data   # VERIFY PostgreSQL 18 PGDATA and volume target in image docs
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 10
    logging: *default-logging
    networks: [backend]
    # NO ports in production

  app:
    image: chatrixpress-app:${APP_VERSION:-local}
    restart: unless-stopped
    env_file: .env
    environment:
      NODE_ENV: production
      HOSTNAME: 0.0.0.0
      PORT: 3000
      MEDIA_DIR: /data/media
    volumes:
      - ${MEDIA_HOST_PATH:-/srv/chatrixpress/media}:/data/media
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 15s
      timeout: 5s
      retries: 5
      start_period: 20s
    logging: *default-logging
    networks: [backend]

  caddy:
    image: caddy:2.11.9-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - ${CADDY_CERTS_DIR:-/etc/chatrixpress/certs}:/etc/caddy/certs:ro
      - caddy_data:/data
      - caddy_config:/config
    depends_on:
      app:
        condition: service_healthy
    logging: *default-logging
    networks: [backend]

volumes:
  postgres_data:
  caddy_data:
  caddy_config:

networks:
  backend:
```

Notes:

- `container_name` can be set for stable backup commands (`chatrixpress-postgres-1` etc.), but avoid conflicts on recreation. The backup script can discover IDs via `docker compose -f /srv/chatrixpress/app/compose.yaml ps -q postgres`; simpler to set explicit names or pass container name.
- **PostgreSQL 18 volume path:** official image major versions have changed `PGDATA`/mount recommendations. Before first start, run `docker run --rm postgres:18.7-alpine env | grep PGDATA` and follow the image docs. The named volume must be mounted where PGDATA lives. A mismatch can initialize a fresh DB on every start or fail. Record the verified path in the README.
- No Redis service. No backup service.
- Health endpoint `/api/health` does a cheap PostgreSQL `SELECT 1` with a 2.5-second timeout and returns 200 JSON `{ "ok": true, "status": "ok" }` or 503; no sensitive details; `Cache-Control: no-store`; robots disallowed (under `/api/`); excluded from Cloudflare cache. No production deployment has been performed yet.

## 5. Caddyfile sketch

```caddyfile
{
    admin off
    # Trust Cloudflare proxy headers to log real client IPs; verify current Caddy syntax
    servers {
        trusted_proxies static <cloudflare ip ranges>
    }
}

<domain> {
    tls /etc/caddy/certs/origin.pem /etc/caddy/certs/origin-key.pem

    encode zstd gzip

    # Upload routes need to accept the 200 MiB video limit (plus multipart
    # overhead); normal routes keep the smaller cap. Verify matcher/directive
    # order in the current Caddy version at deploy time.
    @uploads path /api/media /api/media/* /api/videos /api/videos/*
    request_body @uploads {
        max_size 210MB
    }
    request_body {
        max_size 16MB
    }

    @internal path /api/internal/*
    respond @internal 404

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
        X-Frame-Options "SAMEORIGIN"
        Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
        -Server
    }

    reverse_proxy app:3000

    log {
        output stdout
        format json
    }
}
```

Verify at build:

- `trusted_proxies static ...` syntax/placement in the current Caddy version; do not trust arbitrary client-supplied `X-Forwarded-For` if port 443 is open to the world. Only trust Cloudflare ranges.
- Cloudflare already redirects HTTP -> HTTPS; Caddy still handles port 80 for ACME/redirect as needed. With Origin CA cert and `Always Use HTTPS` at Cloudflare, Caddy port 80 can redirect or return 308; keep port 80 published for flexibility.
- Caddy header directives apply to responses; do not override `Cache-Control` set by the app for public/media routes.
- Do not log full query strings for preview routes if they contain a secret. Configure log redaction/disable query logging for those paths (verify Caddy log options), or keep preview secrets out of query strings via the chosen preview pattern.
- `/api/internal/*` is blocked at Caddy as a reserved prefix. No public internal route exists in v1; if one is added later it must still require its own auth and is not a substitute for access control.

### Cloudflare origin TLS

1. In Cloudflare dashboard create an Origin CA certificate for `<domain>` and `*.<domain>` (or the specific hostname) with appropriate validity.
2. Save `origin.pem` and `origin-key.pem` under `/etc/chatrixpress/certs` (root-only key).
3. Set SSL/TLS mode to **Full (strict)**. Verify `curl -I https://<domain>` shows Cloudflare and origin certificate validates (Origin CA trusted by Cloudflare only; direct curl may need `--cacert` or `-k`).
4. Renew/replace before expiry; calendar reminder. An alternative is Caddy ACME DNS-01 with a Cloudflare API token (DNS edit permission) — verify current Caddy DNS provider support (may require custom Caddy build with plugin; avoid custom Caddy image unless necessary). Origin CA + mounted cert is the default.

## 6. Cloudflare configuration checklist

- [ ] Domain nameservers point to Cloudflare; A record `<domain>` -> VPS IP, proxied.
- [ ] SSL/TLS: Full (strict); Always Use HTTPS; Automatic HTTPS Rewrites; min TLS 1.2+.
- [ ] HSTS enabled after HTTPS verified.
- [ ] Cache Rules exactly as designed in caching doc, ordered correctly.
- [ ] Rate limiting rules for login and form submissions (verify free-plan allowance).
- [ ] Optional: Bot Fight Mode off or carefully tuned so Googlebot isn't challenged; verify Search Console crawl.
- [ ] Cloudflare API token created: Zone -> Cache Purge for this zone only; stored in app env only.
- [ ] Zone ID noted in env (not secret but server-only).
- [ ] Optional: separate `origin.<domain>` DNS-only hostname for ops? DNS-only exposes origin; avoid or firewall. Use SSH port forwarding/local curl for ops instead.
- [ ] Google Search Console domain property verified; sitemaps submitted after launch.

## 7. First deployment (plain steps for README)

1. Create VPS; apply OS updates; configure SSH keys; disable password SSH; enable firewall; install Docker Engine + Compose plugin from official docs.
2. Create host directories and permissions (`/srv/chatrixpress/...`, `/etc/chatrixpress/...`).
3. Create DB/restic credentials in a password manager; generate random values; store restic password off VPS.
4. Create private backup bucket + scoped keys; note endpoint/region/bucket.
5. Clone the application repo to `/srv/chatrixpress/app`; check out the release tag/commit.
6. Create `/srv/chatrixpress/.env` from `.env.example` and fill real values; `chmod 600`. Create `/etc/chatrixpress/backup.env` and `restic-password`; `chmod 600`.
7. Install Cloudflare Origin CA cert files in `/etc/chatrixpress/certs`; confirm Cloudflare DNS/SSL/cache rules.
8. Build images on the VPS (no DB needed): `docker build --target runner -t chatrixpress-app:<version> --build-arg NEXT_PUBLIC_SERVER_URL=https://<domain> .` and `docker build --target migrator -t chatrixpress-migrator:<version> .` (or via `deploy.sh`).
9. Start Postgres only: `docker compose up -d postgres`; wait healthy.
10. Run migrations once with the migrator image attached to the Compose network:
    ```bash
    docker run --rm --network chatrixpress_backend --env-file /srv/chatrixpress/.env \
      chatrixpress-migrator:<version> pnpm payload migrate
    ```
    (Network name must match the Compose network; verify with `docker network ls`. The migrator reads `DATABASE_URI` pointing at `postgres:5432`.)
11. Initialize restic repository (once) and run the first backup:
    ```bash
    set -a; . /etc/chatrixpress/backup.env; set +a
    restic init   # only if repository does not exist; prompts/reads RESTIC_PASSWORD_FILE
    /opt/chatrixpress/bin/backup.sh
    restic snapshots
    ```
12. Start app and Caddy: `docker compose up -d app caddy`; check `docker compose ps` (all healthy).
13. Create the first admin immediately at `https://<domain>/admin` via Payload's first-user screen. Confirm role is admin in the users collection. Do not share the URL before this.
14. Configure site settings, header, footer, categories, and create `about`, `contact`, `privacy-policy` pages plus the contact form through the admin UI. Do **not** run the dev seed in production (it refuses `NODE_ENV=production` and non-local databases). Create author accounts.
15. Run smoke tests and the cache matrix through the public domain; verify HTTPS, headers, robots, sitemaps, media.
16. Install the backup systemd timer/cron and verify a second backup run; run the restore drill before launch.
17. Install uptime monitoring against `/api/health` and `/`; verify disk/log rotation.

## 8. Migrations workflow (development and production)

**Development:**

- Generate a migration after schema changes: `pnpm payload migrate:create <name>` (verify command current).
- Commit migration files under the project's migrations directory.
- Apply locally with `pnpm payload migrate`.
- Do not mix Payload dev `push` and migrations against the same database. Pick one workflow early; if you used push before migrations existed, reset the local DB once and generate the initial migration from a clean state. Document the choice.
- Seed scripts are dev-only, idempotent where practical, and refuse to run with `NODE_ENV=production` or against a non-local `DATABASE_URI`.

**Production:**

- Migrations are forward-only and reviewed. Prefer additive changes (new nullable columns/tables/backfills) so old app code remains compatible during a rolling restart.
- Use the `migrator` image, not the slim runtime app image, because the Payload CLI needs source/config/dependencies.
- Run `pnpm payload migrate:status` via the migrator image before/after when diagnosing.
- Never run `migrate:create` in production. Never run dev `push` in production.
- If a migration is destructive (including hard removal of an optional feature module), take a verified pre-deploy backup and plan a maintenance window; rollback requires restoring the backup. Feature modules follow [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md): prefer soft flag-off first, then a reviewed migration that drops only that feature's data, followed by a new restore drill on the resulting schema.

## 9. Standard update / deploy runbook

Goal: deploy a new version with a rollback path and zero content loss.

1. Announce/coordinate; ensure no migration is running.
2. Acquire the deploy lock (`flock`).
3. Record current image tag/commit and current migration state.
4. Take a pre-deploy DB dump to `/srv/chatrixpress/backups/predeploy/<timestamp>.dump` and verify it is non-empty (`pg_restore -l`). Confirm there is a recent successful off-site backup.
5. Pull/checkout the new code tag into `/srv/chatrixpress/app`.
6. Build `runner` and `migrator` images with a new `APP_VERSION` (public build args only). If build fails, old containers are untouched; stop.
7. Run migrations with the new migrator image on the Compose network:
   ```bash
   docker run --rm --network <compose-network> --env-file /srv/chatrixpress/.env \
     chatrixpress-migrator:<new-version> pnpm payload migrate
   ```
   If migration fails, do not start the new app; investigate. Old app remains on the old DB schema (additive migrations should not break it). Restore pre-deploy dump only if the schema was damaged.
8. `docker compose up -d app caddy` with `APP_VERSION=<new-version>` in the environment/compose override. Do not use `down -v`. App container is recreated; media and DB volumes remain.
9. Wait for healthchecks; verify `/api/health`.
10. Purge everything at Cloudflare (deploy changes templates/assets; stale HTML could reference old asset hashes and break pages). Use the purge utility/manual API with the scoped token. If purge fails, old HTML may reference removed `/_next/static` chunks; Cloudflare edge TTL for HTML is 300s but missing old chunks can break pages until HTML is refreshed. Ensure HTML purge succeeds or keep old static assets available briefly (Next standalone build replaces `.next/static`; old chunk URLs 404). Plan: purge HTML before/after switch and test; document.
11. Smoke test: home loads with fresh HTML; article; category; tag hub (indexable + thin); `/trending`; search; admin login page; one media image; sitemap; 404; security headers; cache HIT after second request; publish a test draft and verify freshness (then unpublish/delete test content); toggle a feature flag in staging only if acceptable and verify purge/404 then restore.
12. Monitor logs/errors for 15 minutes.
13. If a regression is found and no destructive migration occurred: set `APP_VERSION=<previous>` and `docker compose up -d app`; purge HTML; verify. If DB schema changed incompatibly, rollback app may fail; restore pre-deploy dump in a maintenance window as the last resort.
14. Update ops log (version, time, migrations, backup IDs, purge results, issues) and release docs.

A `scripts/deploy.sh` can automate steps 2-12 after they are proven manually. Do not automate untested steps.

### Zero-downtime note

One app replica means a short restart gap is normal and acceptable for v1. Caddy returns 502 for a few seconds while the app starts. A second app container can reduce this, but then `jobs.autoRun` must run on only one instance and media/DB remain shared. Do not add complexity unless launch requirements demand it; Cloudflare may briefly serve cached HTML during the gap. Target deploy window at low traffic.

## 10. Backup design (mandatory, host timer)

### What is backed up

- **PostgreSQL:** nightly `pg_dump -Fc` custom-format dump from the running container.
- **Media:** entire `/srv/chatrixpress/media` directory (originals + generated sizes).
- Both go into **one restic snapshot** with tags `chatrixpress`, `nightly` (or paired snapshots in one run) so DB dump and media state are matched.
- Not backed up by this job: `.env` secrets/certs (owner stores securely; back up encrypted separately offline), Docker images (rebuildable/pullable), Next image cache (rebuildable), logs (not needed).
- RPO: up to 24 hours (nightly). RTO target: ~1-2 hours on a fresh VPS. If a smaller RPO is needed, add WAL archiving as a separate project.

### `backup.sh` outline (verify restic/pg_dump flags at build)

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
exec 9>/run/chatrixpress-backup.lock

flock -n 9 || { echo "backup already running"; exit 0; }

set -a
. /etc/chatrixpress/backup.env
set +a

ts="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_STAGING_DIR"
dump="$BACKUP_STAGING_DIR/chatrixpress-$ts.dump"

# Inherit PGPASSWORD from backup.env without putting it on the command line.
docker exec -e PGPASSWORD "$POSTGRES_CONTAINER" \
  pg_dump -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges \
  > "$dump"

test -s "$dump"
pg_restore --list "$dump" >/dev/null   # verify dump is readable (host needs postgresql-client) or run pg_restore inside container
sha256sum "$dump" > "$dump.sha256"

restic backup --tag chatrixpress --tag nightly -- "$dump" "$dump.sha256" "$MEDIA_DIR"

# Keep 14 daily + 4 weekly snapshots and prune unreferenced data.
restic forget --tag chatrixpress --keep-daily "${RESTIC_KEEP_DAILY:-14}" \
  --keep-weekly "${RESTIC_KEEP_WEEKLY:-4}" --prune

# Local staging cleanup (off-site retention is handled by restic).
find "$BACKUP_STAGING_DIR" -maxdepth 1 -type f -name 'chatrixpress-*.dump*' \
  -mtime +"${BACKUP_DUMP_KEEP_DAYS:-3}" -delete

[ -n "${HEARTBEAT_URL:-}" ] && curl -fsS -m 10 --retry 3 "$HEARTBEAT_URL" >/dev/null || true
echo "backup completed: $ts"
```

Notes:

- Put a `.pgpass` file or pass `PGPASSWORD` via env; avoid showing password in process args. In a root-only script, `docker exec -e PGPASSWORD` inherits the env value without printing it. Verify container env visibility.
- `pg_restore` binary may not exist on the host; install `postgresql-client` matching major version, or run `pg_restore --list` inside the container by copying the dump, or skip host verification after confirming `pg_dump` exit code and non-empty file. Prefer having client tools on host for restore drills.
- First run `restic init` manually after setting env; backup script must not run `init` blindly every time (it fails if existing, and hides config issues).
- restic S3-compatible repos: verify provider-specific repository URL/region/environment (e.g. `s3:https://<endpoint>/<bucket>/prefix`, `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) using current restic docs. Some providers need `--s3-bucket-lookup` or path-style settings; test.
- `restic check` periodically (e.g. weekly via separate timer or monthly) for repository integrity; note it reads data and may be slow.
- Monitor the heartbeat: if no successful backup ping by the expected time, alert. Failure to back up is a launch-critical incident.

### systemd timer (preferred over cron for logs and persistence)

`/etc/systemd/system/chatrixpress-backup.service`:

```ini
[Unit]
Description=ChatrixPress nightly backup
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/opt/chatrixpress/bin/backup.sh
User=root
Nice=10
IOSchedulingClass=idle
```

`/etc/systemd/system/chatrixpress-backup.timer`:

```ini
[Unit]
Description=Run ChatrixPress backup nightly

[Timer]
OnCalendar=*-*-* 02:30:00 UTC
RandomizedDelaySec=15m
Persistent=true

[Install]
WantedBy=timers.target
```

Enable with `systemctl daemon-reload && systemctl enable --now chatrixpress-backup.timer`; verify `systemctl list-timers` and `journalctl -u chatrixpress-backup.service`. Backups run on the host, not as a fourth Compose service.

## 11. Restore runbooks

### 11.1 Full restore to a clean environment (DB + media)

Use this for a lost VPS or catastrophic data loss. Practice it before launch.

1. Provision a clean host or a separate staging Compose project with a different project name/ports/paths to avoid touching production.
2. Install Docker, host tools (`restic`, `postgresql-client` matching major version), create dirs `/srv/chatrixpress/media`, `/srv/chatrixpress/restore` (root-only), `/etc/chatrixpress`.
3. Restore backup env and restic password file from the owner's secure storage. Verify `restic snapshots` lists snapshots.
4. Restore a chosen snapshot to a staging directory:
   ```bash
   restic restore <snapshot-id> --target /srv/chatrixpress/restore
   ```
   The target contains the absolute paths stored in the snapshot (inspect with `restic ls <snapshot-id>`). Locate the newest `chatrixpress-*.dump` and the `media` tree.
5. **Media:** stop app/caddy if running. Copy the restored media tree into `/srv/chatrixpress/media` (rsync with checksums or `cp -a`), fix ownership (`chown -R 1001:1001`, dirs 750/files 640), and verify counts and sample checksums against the restored source.
6. **Database:** start only `postgres` with a fresh named volume; wait healthy. Create/confirm the target database exists and is empty. Restore:
   ```bash
   docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" <postgres-container> \
     pg_restore -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges --clean --if-exists \
     < /srv/chatrixpress/restore/.../chatrixpress-<ts>.dump
   ```
   For a brand-new empty DB, `--clean --if-exists` is harmless. If restoring over an existing DB, stop the app and ensure you intend to overwrite; take a safety dump first. Alternatively restore into a new database name and point the app at it after verification. Verify `pg_restore` exits 0 (some warnings about missing roles/extensions are possible; investigate any error).
7. Start the app using the **same or a compatible newer** image version/migrations state from the snapshot time. If migrations after the snapshot are needed, run the migrator after restore.
8. Run verification SQL/queries: counts of users, articles (published/draft), media, videos, forms, tags, and article-tag relationships; check migration table; verify login as admin (password from snapshot).
9. Smoke test public pages, login, media files (`/api/media/file/...`), video files/range requests (`/api/videos/file/...`), search (reindex if needed), tags/tag hubs, `/trending`, `design-settings`/`feature-flags`, sitemaps, and SEO schema. Purge everything at Cloudflare. Update DNS to the new host if applicable.
10. Re-point backup env/restic to the bucket and run a fresh backup; record the restore drill result (snapshot ID, timestamp, who verified, issues).

### 11.2 Restore a single media file or folder

```bash
restic restore <snapshot-id> --target /tmp/chatrixpress-restore --include /srv/chatrixpress/media/<path>
# verify, then copy into /srv/chatrixpress/media/... with correct ownership
```
Purge the affected media/video URLs at Cloudflare. Remember optimized `/_next/image` copies may stay cached under the same URL; prefer uploading a new media record if changing a published image. Uploaded videos live under `/srv/chatrixpress/media/videos` and are included when the media root is restored.

### 11.3 Restore the database to a pre-deploy dump

Use the pre-deploy dump from `/srv/chatrixpress/backups/predeploy/...`; stop app/caddy, restore with `pg_restore --clean --if-exists` (or into a new DB then swap `DATABASE_URI`), start old app image, purge HTML, smoke test. Announce maintenance and accept data changes since the dump are lost.

### 11.4 Restore drill before launch (required)

- Take a backup with some seeded articles, users, media, form submissions, managed tags + article tags, editorial trending pins, design/flags settings, and at least one contact submission.
- Restore into a clean staging Compose project/temporary environment; verify DB counts, at least 3 media files render (original + sizes), tag hubs/search/tagsNorm, trending, design settings, flags, and contact form.
- Record: date, snapshot ID, backup/restore duration, commands used, counts expected/actual, issues, and time to fix.
- Re-run the drill after any schema-removal migration (hard removal of an optional feature module) before that release is considered complete.
- Do not mark the backup checklist done until this passes.

## 12. Monitoring, logs, and alerting

### Health

- `GET /api/health` checks DB connectivity and returns 200 `{ok:true}`; no auth, no sensitive info, `no-store`. Cloudflare bypasses `/api/*` so it reaches origin.
- Docker healthchecks on `postgres` (`pg_isready`) and `app`. Caddy depends on app healthy at start; restart policies recover crashes.
- External uptime monitor (outside the VPS) checks `https://<domain>/` and/or `/api/health` every 1-5 minutes from at least one region; alerts to owner email/phone. A monitor on the same VPS cannot detect VPS/network failure.
- Cloudflare analytics for traffic/cache; not required as a dependency.

### Host and disk

- Monitor disk usage via provider alerts or a small root script/agent that alerts at 75% and 90%.
- Monitor memory/CPU; app is lightweight at runtime, but image optimizer and traffic spikes use CPU. Swap helps avoid OOM during odd spikes.
- Check `docker stats` during load tests and after launch.
- PostgreSQL volume growth: content + form submissions + versions + jobs. Watch autovacuum; no manual tuning until measured.

### Backup monitoring

- systemd timer journal + heartbeat ping on success. If no heartbeat by a deadline (e.g. 04:00 UTC), alert.
- Weekly `restic snapshots` review; monthly `restic check`; quarterly restore drill (at least DB + media).
- Alert on repeated Cloudflare purge failures in app logs.

### Log rotation

- Docker `json-file` driver with `max-size: 10m`, `max-file: 5` for all three services (set via `x-logging` anchor as above). `docker compose logs --tail=...` for access.
- Caddy logs to stdout (rotated by Docker) by default; if file logging is used instead, configure `roll_size`/`roll_keep`/`roll_keep_for`. Never let logs fill disk.
- Application logs go to stdout/stderr; systemd journal handles backup logs with its own limits.

### Useful operational commands

```bash
cd /srv/chatrixpress/app
docker compose ps
docker compose logs -f --tail=100 app
docker compose logs -f --tail=100 caddy
docker compose logs --tail=100 postgres
docker stats --no-stream
systemctl list-timers | grep chatrixpress
journalctl -u chatrixpress-backup.service -n 100 --no-pager
restic snapshots
df -h
```

## 13. Post-launch maintenance

- **Daily/weekly:** check uptime alerts, backup heartbeat, disk, purge failures, contact form spam, admin lockouts.
- **Monthly:** review official security releases for Next.js, Payload (all packages together), Node, PostgreSQL, Caddy, sharp; check `pnpm audit`; update base images; test backup restore periodically; review disk/media growth.
- **Update procedure:** create a branch/commit, run tests, build image, deploy with pre-deploy dump + rollback tag. Record versions in `03-tech-stack.md`/research log when upgrading major/minor lines. Do not upgrade major lines during a launch week.
- **Certificate:** Cloudflare Origin CA expiry reminder; verify TLS after any change.
- **Cloudflare IP ranges:** if origin firewall is restricted to Cloudflare IPs, update ranges when Cloudflare publishes changes (subscribe/monitor).
- **Content ops:** removing unused media, reviewing form submissions retention, pruning old article versions if DB grows (Payload `maxPerDoc: 20` bounds this).

## 14. README requirements (implementation deliverable)

The implementation README (at repo root or linked from root README) must give plain steps for:

1. What the project is; prerequisites; local development with Docker/Postgres or local Postgres.
2. First setup on a new VPS (summary + link to this runbook), required env vars, directory permissions, Cloudflare setup.
3. How to build/release and deploy a new version (exact commands, rollback), including purge-all after deploy.
4. How to run migrations (dev and prod), including pre-deploy backup and the hard-removal path for optional modules.
5. How to back up now, verify backups, and restore DB + media (with warnings); what to spot-check after restore (tags, trending, design, flags, search).
6. How to create the first admin and staff accounts; how to use tags, tag hubs, design presets, feature flags, trending pins, redirects, and contact submissions safely.
7. Common troubleshooting: uploads fail, images stale, app 502, DB connection, purge failures, disabled route returns 404, stale tag search (reindex/resync).
8. Where secrets live and how to rotate them.
9. Verification commands: cache matrix, health, smoke tests, robots/sitemap/JSON-LD checks.

The README must be tested by following it from a clean checkout or clean staging environment before launch, and updated with any corrections found.
