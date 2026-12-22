# ADR-0027: Docker Compose VPS setup and update automation

- **Status:** Accepted
- **Date:** 2026-12-23
- **Decision owners:** Owner / builder
- **Related docs:** [`13-deployment-and-operations.md`](../13-deployment-and-operations.md), [`DEPLOYMENT.md`](../../DEPLOYMENT.md), [`17-checklists.md`](../17-checklists.md), [`23-implementation-review.md`](../23-implementation-review.md)

## Context

The owner asked to publish the project to GitHub as `chatrixpress`, upload/run it on a VPS that starts with only Linux, and provide a shell script for a fully automatic setup plus another script for multi-step updates.

## Decision

### Repository and images

- Publish the project as the private GitHub repository `Ali-hmede-codes/chatrixpress` with the default branch `main` (visibility can be changed later).
- Use a multi-stage `backend/Dockerfile`:
  - `runner`: Node `24.22.3-bookworm-slim` Next.js standalone runtime;
  - `migrator`: source + dependencies target for Payload migrations and one-off scripts.
- Install dependencies with `npm ci` against `package-lock.json` (not pnpm/Alpine) and keep build-time env placeholders separate from runtime secrets.

### Compose runtime

- Long-running services: `postgres` (`18.7-alpine`, volume at `/var/lib/postgresql`), `app`, and `caddy`.
- `migrator` is a one-off Compose `tools` profile service.
- Only Caddy publishes host ports (`80`, `443`); PostgreSQL and the app stay on the internal Docker network.
- Media is a host bind mount (`MEDIA_HOST_PATH` → `/data/media`); PostgreSQL uses a named volume.
- Caddy uses automatic Let's Encrypt HTTPS from `SITE_DOMAIN`/`ACME_EMAIL`. Cloudflare Origin CA is optional future hardening, not required for first boot.

### Setup and updates

- `setup.sh` is for Ubuntu/Debian:
  - installs Docker Engine/Compose from Docker's official apt repo plus git/curl/openssl/ufw;
  - creates swap automatically on small VPSs when safe;
  - configures UFW for the detected SSH port plus 80/443;
  - generates the production `.env` and root-only admin bootstrap values;
  - builds images, starts PostgreSQL, runs migrations, creates the first admin, starts app + Caddy, and checks HTTPS.
- `update.sh`:
  - requires root and a clean tracked Git tree;
  - fetches/merges the current branch fast-forward;
  - takes and verifies a pre-deploy PostgreSQL custom-format dump;
  - rebuilds images, applies migrations, restarts app + Caddy, waits for `/api/health`, and records the deployed version;
  - never deletes the database or media directory.
- Existing nginx/apache on ports 80/443 is not stopped automatically; setup fails clearly to protect an existing site. Nginx reverse-proxy mode is a future integration, not part of the default path.
- First-admin bootstrap refuses to change existing users; it creates an admin only when the users table is empty.

## Consequences

### Positive

- A fresh Ubuntu/Debian VPS can be prepared without installing Node/PostgreSQL/Caddy directly on the host.
- Updates are predictable, backed up locally, and fast-forward only.
- Secrets stay out of Git; media and database survive rebuilds.

### Limitations / follow-up

- Off-site restic backup automation, a restore drill, Cloudflare purge-on-deploy, and automatic rollback are not implemented yet.
- Setup is apt-based Ubuntu/Debian only.
- A private GitHub repo requires Git authentication on the VPS for clone/pull.
- Existing nginx integration must be handled before deploying over a server that already hosts another site.

## Verification

Verified locally on 23 Dec 2026: ShellCheck + `bash -n`, Caddyfile validation, Compose config, full Docker image builds, all 14 migrations against a fresh PostgreSQL 18.7 container, first-admin create and skip-on-rerun, Caddy HTTPS `/api/health`, admin page 200, API login 200, UID-1000 media write, verified `pg_dump`/`pg_restore` listing, and an end-to-end update-script run against a disposable Git clone/test stack (including backup, rebuild, restart, health, deployed-version, and no-op when current). Typecheck, 211 unit tests, 35 integration tests, and the production build pass. Not verified yet: the host apt/Docker/systemd/UFW provisioning path of `setup.sh` on the real VPS, existing nginx coexistence, Let's Encrypt on the real domain, off-site restic backups, and restore drills.
