# 12 - Configuration and environment variables

**Status:** Decided names and defaults. No real secrets in this file.
**Rule:** `.env.example` mirrors this list with placeholders. Real values live in `/srv/chatrixpress/app/.env` (root-only, `600`) and `/srv/chatrixpress/bootstrap.env` (root only, `600`) on the VPS, never in git. Off-site backup configuration is still pending.

## 1. Environment files on the VPS

| File | Owner / mode | Read by | Contents |
| --- | --- | --- | --- |
| `/srv/chatrixpress/app/.env` | root:root, `600` | Docker Compose interpolation, `app`/`migrator` via `env_file`, setup/update scripts | Runtime app + Postgres + Cloudflare purge + Compose interpolation vars |
| `/srv/chatrixpress/bootstrap.env` | root:root, `600` | setup.sh / migrator `bootstrap:admin` | First-admin bootstrap values; not passed to the long-running app |
| `/etc/chatrixpress/backup.env` | root:root, `600` | root backup script/timer | `PG*` connection values or DB container name, bucket repo URL, bucket keys, restic password file path |
| `/etc/chatrixpress/restic-password` | root:root, `600` | restic via `--password-file` | restic repository password; copy stored off VPS in owner's password manager/offline sealed copy |
| `/etc/chatrixpress/certs/origin.pem`, `origin-key.pem` | optional future Cloudflare hardening | Caddy (mounted read-only in a future config) | Not used by the current automatic Let's Encrypt deployment |

Do not reuse the backup env in the app container. The app's Cloudflare token can purge cache; backup keys can delete backups. Keep them separate.

## 2. Application and Compose variables

Placeholders use `<...>`. Generate random secrets with a password manager or `openssl rand -base64 48` on the VPS; never paste real values into docs/chat.

| Variable | Scope | Required | Example / default | Notes |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | app | yes (set by image/compose) | `production` | Do not override to development in prod |
| `APP_VERSION` | compose | no | `2026.12.18-1` or git SHA | Image tag for rollback |
| `SITE_DOMAIN` | caddy + Compose/setup | yes in production | `news.example.com` | Domain used by Caddy for automatic HTTPS; no scheme/path |
| `ACME_EMAIL` | caddy + Compose/setup | yes | `admin@example.com` | Let's Encrypt account contact |
| `WEB_SERVER_MODE` | compose/setup/update | no | `caddy` | `caddy` (default, ports 80/443) or `nginx` (existing host nginx, app published on loopback only) |
| `APP_HOST_PORT` | nginx mode | no | `4100` | Localhost port for the app in `nginx` mode (`127.0.0.1:4100` → container `3000`) |
| `NEXT_PUBLIC_SERVER_URL` | app (build-time inline + runtime) | yes | `https://<domain>` | No trailing slash. Used for canonical URLs/metadata/robots. Changing it requires image rebuild. |
| `PAYLOAD_SECRET` | app | yes | 48+ random bytes | Signs Payload tokens. Rotating invalidates sessions. Never commit/log. |
| `DATABASE_URI` | app | yes | `postgresql://chatrixpress:<url-encoded-db-password>@postgres:5432/chatrixpress` | Internal Compose hostname `postgres`. Prefer URL-safe DB password chars; if special chars, percent-encode. |
| `POSTGRES_USER` | postgres + compose | yes | `chatrixpress` | Used to init DB and healthcheck |
| `POSTGRES_PASSWORD` | postgres + compose | yes | random | Strong; no `$` that Compose would interpolate unless escaped; URL-safe recommended |
| `POSTGRES_DB` | postgres + compose | yes | `chatrixpress` | |
| `MEDIA_DIR` | app | yes in container | `/data/media` | Must match bind mount; local dev `./.media`. Uploaded videos live under `$MEDIA_DIR/videos`; no separate env var. |
| `MEDIA_HOST_PATH` | compose | no | `/srv/chatrixpress/media` | Host bind mount source |
| `SITE_TIMEZONE` | app | recommended | `Asia/Beirut` default | IANA timezone for display and date formatting. `UTC` counts as not chosen (section 8). |
| `SITE_OG_LOCALE` | app | no | empty; e.g. `ar_IQ` | Optional `og:locale`; omit unless owner confirms |
| `BREAKING_WINDOW_HOURS` | app | no | `24` | Breaking strip window |
| `WEBHOOK_ALLOW_PRIVATE_URLS` | app | no | unset (`false`) | `true` lets webhooks reach private addresses and plain `http://`, only for a receiver on the same server ([`25-webhooks.md`](25-webhooks.md)) |
| `PREVIEW_SECRET` | app | yes | random | Preview route secret, used together with a staff session by `/next/preview` and the admin Preview button; rotate if leaked; never log full preview URLs |
| `CLOUDFLARE_PURGE_ENABLED` | app | production yes | `true` | `false` in dev/test to skip API calls |
| `CLOUDFLARE_ZONE_ID` | app | when purge enabled | `<zone id>` | Not secret but server-only |
| `CLOUDFLARE_API_TOKEN` | app | when purge enabled | `<scoped token>` | Zone:Cache Purge only; server-only, not `NEXT_PUBLIC_` |
| `SMTP_*` | app | optional | - | Only if contact email notifications are enabled; requires official Payload email adapter; not installed by default |
| `SENTRY_DSN` | app | no | - | Not used in v1 (Sentry plugin optional/deferred) |
| `LOG_LEVEL` | app | no | `info` | App logging level if supported by implementation |
| `SEED_ALLOW` | dev scripts | no | unset | Seed script refuses production regardless; optional extra guard |
| `PORT` | app | no | `3000` | Next standalone default; Compose internal |
| `HOSTNAME` | app | no | `0.0.0.0` | Next standalone binds all interfaces in container |

### Notes on build-time variables

- Because public pages are dynamic, `next build` should need **no database** and **no real secrets**. If `payload.config.ts` throws when env is missing during build, set obviously fake build-only placeholders in the builder stage (`PAYLOAD_SECRET=build-placeholder-not-a-secret`, dummy `DATABASE_URI`) and never copy them to the runtime stage. If any page still tries to query the DB at build, fix the page to be dynamic; do not pass a real database URL into Docker build.
- `NEXT_PUBLIC_SERVER_URL` is inlined into client/server bundles at build. Pass it as a build arg (public), and rebuild on domain change.
- Verify Next 16 standalone env loading: runtime env must be present in the container (Compose `env_file`/`environment`); do not expect `.env` inside the image.

## 3. Backup environment (`/etc/chatrixpress/backup.env`)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `COMPOSE_PROJECT` | yes | `chatrixpress` | Used to find containers/volumes if not using `docker compose exec`; prefer explicit container name or `docker compose` with `-f` and `--env-file` |
| `POSTGRES_CONTAINER` | yes | `chatrixpress-postgres-1` | Verify actual container name with `docker ps`; set `container_name` in Compose for stability |
| `POSTGRES_USER` / `POSTGRES_DB` | yes | `chatrixpress` | For `pg_dump` |
| `PGPASSWORD` | yes | `<postgres password>` | Must match `POSTGRES_PASSWORD`; used by `docker exec -e PGPASSWORD` for `pg_dump`; root-only env, never app env |
| `BACKUP_STAGING_DIR` | yes | `/srv/chatrixpress/backups/db` | Root-only; holds current/recent dump files |
| `BACKUP_DUMP_KEEP_DAYS` | no | `3` | Local uncompressed/custom dump retention; off-site restic retention is separate |
| `MEDIA_DIR` | yes | `/srv/chatrixpress/media` | Backed up by restic |
| `RESTIC_REPOSITORY` | yes | `s3:https://<endpoint>/<bucket>/chatrixpress-restic` | Verify provider-specific restic URL format and region/env |
| `RESTIC_PASSWORD_FILE` | yes | `/etc/chatrixpress/restic-password` | File mode 600 |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | yes | scoped keys | Bucket-scoped, no admin rights |
| `AWS_DEFAULT_REGION` (or provider-specific) | as needed | `<region>` | Verify restic S3 docs for provider (Contabo/B2 endpoints, region, `s3:https://...`) |
| `RESTIC_KEEP_DAILY` | no | `14` | |
| `RESTIC_KEEP_WEEKLY` | no | `4` | |
| `HEARTBEAT_URL` | optional | `<provider URL>` | Dead-man's-switch ping after successful backup; contains a secret URL, keep root-only and out of logs |

## 4. Application config defaults (non-env)

Record these in `payload.config.ts` / code and verify at build:

| Setting | Default |
| --- | --- |
| `serverURL` | `NEXT_PUBLIC_SERVER_URL` |
| `admin.user` | `users` |
| `admin.importMap.baseDir` | template default |
| `admin.meta.titleSuffix` | `- <siteName>` (site name may come from constant or env; runtime admin can't easily read DB at config time) |
| `i18n` | `supportedLanguages: { ar }`, `fallbackLanguage: 'ar'` |
| `graphQL.disable` | `true` (verify key) |
| `telemetry` | `false` (no Payload telemetry/phone-home if configurable; verify key) |
| `defaultDepth` / `maxDepth` | template defaults; pages pass explicit small depth |
| `db` | `postgresAdapter({ pool: { connectionString: process.env.DATABASE_URI }, push: false })` in production; migration workflow in dev; verify current adapter keys |
| `cors` / `csrf` | Same origin (`NEXT_PUBLIC_SERVER_URL`), plus localhost dev; no wildcard in production |
| `upload` limits | collection-level as in media doc: images 10 MiB, videos 200 MiB (`VIDEO_MAX_UPLOAD_MB` constant in `src/lib/video.ts`); global upload defaults reviewed. Reverse-proxy body limits for upload routes must exceed the video limit. |
| `jobs.autoRun` | Implemented/verified in Payload 3.97.0: `[{ cron: '* * * * *', queue: 'default' }]`; the HTTP jobs runner access is admin-only |
| `typescript.outputFile` | template default (`payload-types.ts`) |
| `trailingSlash` (Next) | `false` |
| `output` (Next) | `'standalone'` |
| `poweredByHeader` | `false` |
| `images.formats` | `['image/webp']` (AVIF deferred; see caching doc) |
| `images.minimumCacheTTL` | e.g. `2592000` (30 days); align with Cloudflare rule |
| `images.qualities` | e.g. `[75]` if required; verify Next 16 config |
| `design-settings` / `feature-flags` | DB globals (admin-managed), not env vars; defaults seeded from `src/design/presets.ts` and the flag table in [`19-modular-features-and-removal.md`](19-modular-features-and-removal.md) |
| Trending window/limit | Constants in [`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md): 48h default window, `TRENDING_LIMIT = 5`; not env-configurable in v1 |
| `typescript.ignoreBuildErrors` | `false` |
| `eslint.ignoreDuringBuilds` | `false` (or run lint separately; never hide errors) |
| `serverURL` + media `afterRead` | normalize media URLs to relative for Next/Image |

## 5. Docker Compose variables (interpolation)

| Variable | Example | Notes |
| --- | --- | --- |
| `APP_IMAGE` | `chatrixpress-app:${APP_VERSION:-local}` | Rollback by changing `APP_VERSION` |
| `MEDIA_HOST_PATH` | `/srv/chatrixpress/media` | Bind mount source |
| `SITE_DOMAIN` / `ACME_EMAIL` | `news.example.com` / `admin@example.com` | Passed to Caddy; it obtains certificates automatically |
| `CADDYFILE_PATH` | `./Caddyfile` | Or config path |
| `POSTGRES_PORT` | not set in production | Never publish DB in production Compose |
| `APP_BUILD_CONTEXT` | `./backend` | |

## 6. `.env.example` (names only; implementation creates this)

```dotenv
# ---- Public / build-time ----
SITE_DOMAIN=example.com
ACME_EMAIL=admin@example.com
NEXT_PUBLIC_SERVER_URL=https://example.com
APP_VERSION=local
WEB_SERVER_MODE=caddy
APP_HOST_PORT=4100

# ---- App runtime ----
NODE_ENV=production
PAYLOAD_SECRET=replace-me-with-a-long-random-secret
DATABASE_URI=postgresql://chatrixpress:replace-me@postgres:5432/chatrixpress
MEDIA_DIR=/data/media
SITE_TIMEZONE=Asia/Beirut
SITE_OG_LOCALE=
BREAKING_WINDOW_HOURS=24
WEBHOOK_ALLOW_PRIVATE_URLS=false
PREVIEW_SECRET=replace-me-with-a-random-preview-secret

# ---- Cloudflare purge (server-only) ----
CLOUDFLARE_PURGE_ENABLED=false
CLOUDFLARE_ZONE_ID=
CLOUDFLARE_API_TOKEN=

# ---- PostgreSQL container ----
POSTGRES_USER=chatrixpress
POSTGRES_PASSWORD=replace-me-with-a-strong-password
POSTGRES_DB=chatrixpress

# ---- Host paths used by Compose ----
MEDIA_HOST_PATH=/srv/chatrixpress/media
CADDY_CERTS_DIR=/etc/chatrixpress/certs

# ---- Optional; not installed in v1 ----
# SMTP_HOST=
# SMTP_PORT=
# SMTP_USER=
# SMTP_PASSWORD=
# SMTP_FROM=
# SENTRY_DSN=
```

## 7. Secrets handling checklist

- [ ] `.env`, `.env.*`, certs, backup env, media, dumps are in `.gitignore` and `.dockerignore` (except `.env.example` in git).
- [ ] `.env.example` has placeholders only.
- [ ] Real values set on VPS with `600`/`640` permissions and appropriate group for Docker Compose.
- [ ] `PAYLOAD_SECRET`, DB password, `PREVIEW_SECRET`, Cloudflare token, bucket keys, restic password are all unique and stored in a password manager.
- [ ] Restic password stored off the VPS (password manager + sealed offline copy).
- [ ] No secret is prefixed `NEXT_PUBLIC_`.
- [ ] Logs checked to ensure tokens/cookies/preview secrets are not printed.
- [ ] Rotating `PAYLOAD_SECRET` logs out all staff (expected; document procedure).
- [ ] Backup env not passed to the app container; Cloudflare token not passed to backup script.

## 8. Timezone and locale notes

- `SITE_TIMEZONE` must be a valid IANA name (e.g. `UTC`, `Asia/Baghdad`, `Asia/Riyadh`, `Africa/Cairo`). An invalid name falls back to `Asia/Beirut` with a warning.
- The value `UTC` also means `Asia/Beirut`: older versions of `setup.sh` wrote it before the owner chose, so servers keep it in `.env`. For real UTC, set `Etc/UTC`.
- Formatting helpers always pass `timeZone: SITE_TIMEZONE` to `Intl.DateTimeFormat`; server and browser output should match. Since pages are server-rendered and cached, hydration mismatches are avoided for dates (render as text, no client-side reformat).
- `SITE_OG_LOCALE` is optional. Do not guess a country; omit if the owner has not chosen.

## 9. Changing configuration safely

- Changing env values in `/srv/chatrixpress/.env` requires `docker compose up -d` (recreate affected containers). For `NEXT_PUBLIC_*` values, rebuild the app image.
- Changing Cloudflare purge token or zone: update env, recreate app, test purge with a draft publish, check logs.
- Changing `SITE_TIMEZONE`: rebuild not required unless inlined? It is runtime env if read at render time; recreate app container, purge everything so cached HTML uses new timezone.
- Maintain a dated note in the ops log for every env/config change (name changed, not secret value).
