# 11 - Security and privacy

**Status:** Decided controls; platform settings and exact headers verified at build. Extends privacy/no-engagement, admin-only design/flags/trending, and CSP style handling for [ADR-0006](adr/0006-modular-features-and-flags.md), [ADR-0007](adr/0007-managed-hashtags-and-tag-hub.md), and [ADR-0008](adr/0008-curated-design-and-editorial-trending.md).
**Verify at build:** Cloudflare rate limiting free-plan allowance, Cloudflare Access availability/limits, current Cloudflare IP ranges, Caddy header syntax, Payload CSRF/CORS config, current OWASP guidance for headers/CSP.

## 1. Threat model (practical, v1)

| Asset | Threat | Primary controls |
| --- | --- | --- |
| Staff accounts and admin | Password guessing, credential stuffing, session theft, privilege escalation | Strong unique passwords, Cloudflare rate limit on login, Payload lockout, HttpOnly/Secure/SameSite session cookies, optional Cloudflare Access second layer, server-side role checks, HTTPS only |
| Unpublished drafts | Unauthorized read via API, IDOR, preview links, cache leak | Read access constraints (author own, public published only), preview auth + secret, Cloudflare bypass for staff/preview cookies, tests |
| Publishing integrity | Author publishes/unpublishes/schedules/deletes, changes author, edits admin-only article flags (`featured`, `breaking`, `trending`, `trendingUntil`), or writes the hidden legacy `relatedArticles` field | Access rules + `beforeOperation` draft guard + field-level access + tests; admin-only publish and admin-only flag fields; related articles are automatic |
| Site layout/settings | Author or anonymous changes header/footer/pages/categories/redirects/design presets/feature flags/tag metadata | Admin-only access on those collections/globals and tag update/delete; hidden UI is only UX. Design settings expose only allowlisted preset selects, never raw CSS/HTML/scripts/font uploads. |
| Public site | Defacement via XSS (rich text, SVG, redirects), open redirect, cache poisoning | Safe Lexical rendering, no raw HTML, no SVG uploads, link URL validation, redirect target validation, cache key discipline, no cookie-derived cache poisoning |
| Contact form | Spam, flooding, injection, data exposure | Cloudflare rate limit, body size limit, validation, stored submissions admin-only, no uploads/payments, HTML-escaped display by React/Payload |
| Media volume | Malicious file upload, path traversal, disk exhaustion, XSS via SVG/HTML | Raster-only validation with sharp, size limits, Payload filename handling, non-root app, volume permissions, disk monitoring |
| Video uploads (`videos`) | Disguised/non-video files, oversized uploads, path traversal, disk exhaustion, unauthorized replace/delete | Real container-signature + size validation (200 MiB) in a `beforeValidate` hook, detected MIME stored, staff create/admin update-delete, delete guard for article hero use, proxy matcher excludes upload routes so bodies are not truncated, non-root app/volume permissions/disk monitoring |
| Outgoing webhooks | Server used to reach private services (SSRF), forged news sent to receivers, leaked key or URL, unpublished content leaving | Admin-only; HTTPS and public addresses only, checked on the connected DNS answer; no redirects; HMAC signature with id and timestamp; key encrypted and hidden; content re-read as an anonymous visitor ([`25-webhooks.md`](25-webhooks.md)) |
| Ads | Script injected through pasted ad code, unsafe ad links, network scripts reading pages, reader tracking | Admin-only; pasted code is never output as it is: only checked ids, optAd360-domain script addresses and one rebuilt empty `ins`/`div`; links use the safe-URL check and `rel="sponsored noopener"`; network scripts only when chosen, never in previews or the admin |
| Public author data | Email/session/lock data leaking through author pages or public article relations | `/api/users` remains denied to guests; server-only author projection selects only `name`/`jobTitle`/`bio`/`avatar`; `articles.author` exposes only the relationship id; integration tests assert no email/login fields |
| Article video (hero and inline blocks) | Malicious iframe/URL injection, mixed content, unwanted third-party loads, uploaded-file abuse | HTTPS-only allowlist parser (YouTube/Vimeo/direct media) for URL sources; uploaded videos pass the `videos` collection validation; no arbitrary HTML block; privacy-enhanced embed hosts; click-to-play facade; lazy embed/load |
| Server | Port scanning, SSH brute force, exposed database, Docker daemon exposure | Host firewall (22/80/443), SSH keys only, PostgreSQL no published port, app port not published, Docker socket not mounted into app, unattended upgrades |
| Secrets | Leaked via git, build args, logs, chat, browser bundle | Env files outside git, `.dockerignore`, server-only code, no secrets in `NEXT_PUBLIC_*`, redaction in logs, scoped tokens |
| Backups | Ransomware/deletion/local loss, credential leak, unreadable backups | Private bucket, scoped keys, encrypted restic repo, password stored off VPS, host-only credentials, restore drills |
| Availability | Resource exhaustion, bot floods, bad deploy | Cloudflare caching/rate limits, container restart policies, healthchecks, disk/CPU alerts, load test, rollback steps |
| Privacy | Reader tracking, engagement profiling, PII in form submissions | No reader accounts/comments/newsletter; no view/like/reaction/share counters or engagement tracking; no third-party analytics; ad network scripts only if an admin chooses one; only contact form data, admin-only, retention policy documented |

This is a small news site, not a bank. Prioritize the controls that prevent takeover, defacement, data loss, and leaked staff access.

## 2. Authentication and staff access

- **Payload auth only.** No NextAuth/Auth.js, no custom JWT, no OAuth in v1.
- `useSessions: true`; sessions revocable; cookie `HttpOnly`, `Secure` in production, `SameSite=Lax`, custom prefix. `serverURL` set to production HTTPS origin. Verify cookie attributes in browser/curl after login.
- No public registration. `users.create` access is admin-only except the zero-user bootstrap; test that after the first admin exists, anonymous/author create requests are rejected. Complete first-admin setup immediately after first deploy before announcing the site.
- **Password policy for staff:** unique passwords of at least 16 characters generated by a password manager; no reuse; stored only in the password manager, never in docs/chat. If a custom validator is added, keep it simple (length >= 12/16) and verify it runs on plaintext at the right hook; do not log passwords.
- **Lockout:** `maxLoginAttempts: 5`, `lockTime: 15 minutes` (verify units). Test that repeated failures lock the account and that an admin can unlock/manage access.
- **Rate limiting:** Cloudflare WAF rate limiting rule for `POST /api/users/login` (and any alternate login path discovered), e.g. 10 requests per minute per IP, block/mitigate for 10 minutes. Free-plan rule allowances change; verify at build. If Cloudflare's free plan allows only one rule, apply it to login first, then form submissions.
- **Two-step login:** Payload core does not provide TOTP/2FA in the documentation reviewed on 18 Dec 2026 (re-verify current features). Options in order:
  1. **Cloudflare Access (Zero Trust) in front of the admin**: email one-time PIN or SSO for staff, plus an Access policy protecting `/admin*` and the sensitive API paths the admin uses. Complication: protecting `/api/*` while leaving public `/api/media/file/*` and public form endpoints accessible. This is feasible with Access application paths/exclusions, but must be tested thoroughly (login, media upload/preview, public media, Googlebot, contact form). Verify free-plan user limits and origin bypass protection (firewall allow only Cloudflare IPs / Authenticated Origin Pulls). Treat as **recommended optional hardening**, not a launch blocker if time runs out.
  2. Strong passwords + lockout + Cloudflare rate limit + uptime alerts (minimum v1).
  3. Later: add a real TOTP/multi-factor flow with an ADR; do not hand-roll crypto.
- **No secrets in admin content.** Do not store API tokens in globals/fields.

## 3. Authorization

- Follow [`05-permissions.md`](05-permissions.md) exactly. Access checks use server-side `req.user`, not body fields.
- Public page reads use Payload Local API with `overrideAccess: false`. Never use `overrideAccess: true` in public pages or public route handlers.
- Field-level protection keeps `users.role` admin-only and allows `users.jobTitle`, `users.bio`, and `users.avatar` for an admin or the record's owner only (`selfOrAdminField`). Other protected fields: `articles.authorName`, admin-only article flags (`featured`, `breaking`, `trending`, `trendingUntil`), and tag `key`/`slug`/metadata (authors may create a tag with generated slug and attach tags to their own articles; only admins edit/delete tags). The legacy `articles.relatedArticles` field is hidden and not writable. Uploaded `articles.videoFile` is staff-editable on own drafts and uses the validated `videos` collection. `articles.author` is read-public as a relationship id for author bylines; the Users collection remains private to guests, with staff reads/updates limited to their own record. `design-settings` and `feature-flags` updates are admin-only.
- Feature flags are product switches, not authorization: access rules, author guard, and published-only public reads stay enforced whether a flag is on or off ([`19-modular-features-and-removal.md`](19-modular-features-and-removal.md)). Never store private data in a flagged module or expose it through a "disabled" route.
- Tag deletion is blocked while referenced by any article (main rows at minimum; verify version tables); tag slug/title edits are admin-only and trigger cache purge plus search resync.
- Bulk operations and REST endpoints are covered by the permission test suite. UI hiding is never sufficient.
- Author admin workspace (ADR-0020, expanded by ADR-0028): `proxy.ts` verifies the signed `chatrixpress-token` and redirects author sessions from any admin path except Articles, `/admin/globals/breaking-news`, their own `/admin/collections/users/{ownId}`, and login/logout/account. This is UX-only; collection/global access rules remain the security boundary: authors can add/edit/delete breaking headlines, update only their own allowed profile fields, and cannot change roles or other users' records.
- Preview routes:
  - Must verify the logged-in staff user and that they can read the target draft (`payload.auth` + access). **Implemented:** `/next/preview` requires `PREVIEW_SECRET` **and** a session; article/page targets are read with `overrideAccess: false`; authors can preview only their own article drafts, admins any draft/page.
  - Must reject absolute/external redirect targets (use a safe-redirect helper that only permits same-origin relative paths). **Implemented:** only article/page paths are parsed, and the redirect uses the canonical path built from the stored document.
  - Must enable Next draft mode via its secure preview cookie, set `no-store`, and never let the preview URL be cached. **Implemented:** `__prerender_bypass` is set only after auth+access; preview responses carry `private, no-store` and `noindex, nofollow`; `/next/preview` sends `Referrer-Policy: no-referrer`; `/next/preview/exit` is POST and validates its return path.
  - Do not share a static preview secret in a public URL that grants access without verifying the staff user. The preview secret is a second factor only; the admin Preview button embeds it only in authenticated admin-generated links. Rotate it if leaked and never log full URLs containing it.

## 4. Web security controls

### 4.1 HTTPS and TLS

- Cloudflare proxied (orange cloud), SSL/TLS mode **Full (strict)**.
- Origin certificate: Cloudflare Origin CA certificate for the zone installed in Caddy (mounted read-only from host, not in git). Alternatively DNS-01 ACME; do not use HTTP-01 if Cloudflare proxy blocks it. Verify certificate renewal before expiry.
- Cloudflare: Always Use HTTPS, Automatic HTTPS Rewrites, minimum TLS 1.2 (or higher as supported), HSTS enabled carefully after confirming all subdomains are HTTPS. Start with a sane max-age; do not include preload unless the owner understands it.
- Caddy redirects port 80 to HTTPS (origin; Cloudflare handles visitor HTTP -> HTTPS too).

### 4.2 Origin exposure

- Host firewall (UFW or provider firewall): default deny inbound; allow 22/tcp from owner IPs if possible, 80/tcp, 443/tcp. No 5432, no 3000.
- Production Compose must not publish PostgreSQL or app ports. `caddy` publishes 80/443 only.
- Strongest option: restrict 80/443 to current Cloudflare IP ranges (verify list at build) so attackers cannot bypass Cloudflare/WAF. Caveat: Let's Encrypt/Origin CA path and direct origin access for operations/tests must be accounted for; if using Cloudflare-only allowlist, use Origin CA and test from allowed IP, and remember to update ranges if Cloudflare changes them. If this is too fragile for launch, keep 80/443 open with Cloudflare proxy and strong origin TLS; do not expose DB/app.
- Cloudflare Authenticated Origin Pulls optional; with Origin CA and Full (strict) plus firewall allowlist, origin bypass is limited.
- SSH: key-only (`PasswordAuthentication no`, `PermitRootLogin prohibit-password` or a sudo user), fail2ban optional/verify with key-only, unattended-upgrades. Docker daemon socket not mounted into app/caddy.
- Caddy blocks `/api/internal/*` from public traffic (return 404) and caps request body size. Any internal endpoint also requires a secret and only listens via app network.

### 4.3 Security headers

Set baseline headers at Caddy (and/or Next) on responses. Verify Payload admin still works.

| Header | Value |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` (only after HTTPS verified; adjust) |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `SAMEORIGIN` (and/or CSP `frame-ancestors 'self'`) |
| `Permissions-Policy` | disable camera, microphone, geolocation, payment, usb, etc. `camera=(), microphone=(), geolocation=(), payment=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` (test admin/preview; optional) |
| `Content-Security-Policy` | See below; do not ship a broken strict CSP just to tick a box |
| `Server` | Remove/replace if possible (`-Server` in Caddy) |
| `X-Powered-By` | Disabled via Next `poweredByHeader: false` |

**CSP:** Next.js and Payload admin use inline scripts/styles and eval in development. A strict nonce-based CSP is possible for Next with work, but admin complicates it. v1 plan:

1. Ship a **report-only** CSP first, collect violations on public site + admin + preview + media + `/_next/image`.
2. Build a production allowlist-based CSP (default-src 'self'; img-src 'self' data:; script-src 'self' plus required inline handling; style-src 'self' 'unsafe-inline' if required; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests; and, when article video is enabled, `frame-src https://www.youtube-nocookie.com https://player.vimeo.com` and the direct-video host if applicable) tuned from violations.
3. **Design tokens vs CSP:** `design-settings` is applied as CSS variables and data attributes on `<html>` from the first HTML response ([`22-design-and-editorial-tools.md`](22-design-and-editorial-tools.md)). If `style-src`/`style-src-attr` blocks inline style attributes, use a nonce/hash or a generated same-origin CSS route; record the chosen method and test no FOUC on home/article/category/tag/trending. Only allowlisted preset values are emitted; never interpolate admin-free text into CSS.
4. **Ad networks vs CSP:** AdSense and optAd360 load scripts, frames and images from many changing partner domains. If a network is on ([`26-ads.md`](26-ads.md)), a host allowlist will block ads; check the network's own CSP guidance first.
5. Enforce only after verifying login, Lexical editor, media library, preview, contact form, and public pages. If enforcement would delay launch, launch with report-only and a dated follow-up. Record in checklist.

Do not add HSTS preload, COEP/COOP/CORP, or strict CSP values without testing Cloudflare + admin.

### 4.4 XSS and rich content

- Lexical JSON is rendered by our own React renderer: text nodes are escaped by React; only allow safe node types (paragraph, heading, list, listitem, link, quote, horizontal rule, upload/media, linebreak, text, and the validated `videoEmbed` block). Unknown nodes are ignored or rendered as plain text, not `dangerouslySetInnerHTML`.
- No raw HTML block and no free-form embed. Video surfaces are the validated `videoFile` upload, the validated article `videoUrl` field, and the `videoEmbed` block, all rendered by our own player component from allowlisted/validated sources.
- Link URLs validated on server/render: allow `http://`, `https://`, `mailto:`, and root-relative `/`; reject `javascript:`, `data:`, `vbscript:`, protocol-relative `//` unless intended; external links get `rel="noopener noreferrer"`.
- No SVG uploads; media served with correct `Content-Type` from Payload and `nosniff`. Raster files only for images. Uploaded videos must carry a verified MP4/WebM/Ogg video signature; the client MIME is not trusted.
- JSON-LD: build typed graph nodes from real data only; escape `<`, `>`, `&`, U+2028, and U+2029 before injecting into `<script type="application/ld+json">`; never build JSON-LD by string concatenation with user text; never emit `interactionStatistic`, fake ratings/reviews, or hidden FAQ ([`21-seo-automation-and-schemas.md`](21-seo-automation-and-schemas.md)).
- Redirects: validate `from`/`to`; no open redirects; reject control chars and protocols other than https/root-relative.
- Contact form submissions are rendered as escaped text in admin (Payload/React default); never interpolate into HTML emails/templates.
- No raw HTML/CSS/script fields in `design-settings`; preset selects are validated server-side against `src/design/presets.ts`. No view/like counters or engagement-tracking endpoints exist, so there is no public write path for engagement metrics.

### 4.5 CSRF, CORS, and request limits

- `serverURL` = production origin; Payload CSRF uses same-origin; keep `csrf` allowlist to our origin only (and localhost in dev). No wildcard CORS in production. Verify Payload config keys.
- Cookie `SameSite=Lax`, `HttpOnly`, `Secure`; state-changing endpoints require Payload's cookie auth/CSRF protections. Public form submissions are unauthenticated by design and validated/rate-limited.
- Caddy/reverse-proxy request body cap: keep a small default for normal routes, and allow at least slightly over 200 MiB on `/api/media` and `/api/videos` upload routes (or leave those routes out of a global body cap); Payload's hooks enforce the tighter 10 MiB image / 200 MiB video limits. The Next.js proxy matcher must continue to exclude upload routes so upload bodies are not buffered/truncated.
- Next server actions (if any) validate auth and inputs; prefer Payload endpoints where access control already exists.
- Disable GraphQL API in Payload config if unused (verify key). If left enabled, it inherits access control but adds surface; blocked in robots and CORS still applies.

### 4.6 Rate limiting and abuse

- Cloudflare rate limit rules:
  - Login: `POST /api/users/login` (and `/api/users/refresh` if applicable): e.g. 10/min/IP, mitigate 10 min. Tune so shared office NAT staff are not locked out. Payload lockout is the account-level backstop.
  - Form submissions: the public UI posts to `POST /api/contact`; the direct `POST /api/form-submissions` collection create also remains public and validated per the permissions plan. Cloudflare rules must cover **both** paths (e.g. 5/min/IP, block 10 min). The app-level limiter on `/api/contact` is in-memory and does not cover direct collection writes.
  - Optional: admin API GET/POST burst limit for authenticated paths if abuse observed; do not block normal editing/upload traffic.
- Rate-limit responses: Cloudflare default block/challenge; public form UX handles 429.
- Monitor logs for repeated 401/403/429 and lockouts. Alert on a spike.
- No CAPTCHA/Turnstile in v1; add via ADR if spam becomes a real problem.

## 5. Secrets and configuration hygiene

- Files outside git and Docker build context: `.env` (runtime app + compose), `/etc/chatrixpress/backup.env` (root-only backup credentials), origin cert/key files, restic password. `.gitignore` covers `.env*` except `.env.example`; `.dockerignore` excludes `.env*`, `.git`, media, backups, tests artifacts, docs optionally.
- `.env.example` contains names and placeholder values only; no real domains/keys required if placeholders are obvious.
- App runtime env includes DB creds, Payload secret, preview secret, Cloudflare purge token. Backup credentials are **not** in the app container.
- `NEXT_PUBLIC_SERVER_URL` is public by nature. Never put secrets in `NEXT_PUBLIC_*`; the only planned public build value is the site URL.
- Docker build: no runtime secrets passed as build args. If the build needs placeholder env for Payload config parsing, use obviously fake build-time values inside the builder stage only; no secrets are needed because pages are dynamic and build has no DB.
- Log hygiene: do not log tokens, cookies, passwords, authorization headers, full preview URLs with secrets, or form submission bodies. Purge errors log zone ID/path count, not token.
- Git: never commit `.env`, dumps, media, certs, `node_modules`, `.next`. Consider `git secrets`/gitleaks scan before making repo public; at minimum run `git grep` for secret patterns and review staged files.
- If a secret leaks: rotate immediately (Payload secret invalidates sessions; DB password rotate + update env + restart; Cloudflare token rollback; backup keys rotate; restic password change needs new repo/snapshots plan).

## 6. Database security

- PostgreSQL only on the internal Compose network. No `ports:` in production Compose for `postgres`. Compose network not externally routable.
- Strong random DB password (URL-safe characters to avoid URI escaping issues; or URL-encode properly). Separate database and user; app user is owner/migrator in v1 (simplest). A separate least-privilege runtime role is a post-launch hardening if migrations are split.
- Container runs official `postgres:18.7-alpine`; data in named volume `postgres_data`; restart policy; healthcheck.
- Backups: `pg_dump -Fc` run as root via `docker exec` with `PGPASSWORD` from env (not on command line visible in process list; use `docker exec -e PGPASSWORD` or `.pgpass` inside container). Restrict backup directory permissions.
- Do not expose pgAdmin/Adminer.
- Database logs do not log statements with secrets; PostgreSQL default logging safe.

## 7. Backups and ransomware resilience

- Private bucket; public access blocked; bucket credentials scoped to that bucket/prefix; versioning if provider supports; no app container access.
- restic repository encrypted client-side; password kept off VPS and in a secure offline copy. Without it backups are useless.
- Nightly timer with `flock`/lock so runs don't overlap; logs to journald; alert on failure (dead-man's-switch/uptime check).
- Retention: 14 daily + 4 weekly initial plan (restic `forget --keep-daily 14 --keep-weekly 4 --prune`). Pruning rewrites repo data; ensure bucket supports required operations; verify restic docs. Keep at least 2 weekly before relying on it.
- Test restore before launch and quarterly. A backup that has never been restored is not a backup.
- Pre-deploy DB dump kept locally for quick rollback (not a replacement for off-site).
- Immutability/object lock optional; if provider supports object lock on the bucket/prefix, consider for ransomware protection. Verify provider features.

## 8. Privacy

- No reader accounts, comments, newsletters, view/like/reaction counters, engagement tracking, or analytics scripts in v1. No tracking cookies on public pages, unless an admin turns on an ad network: then readers' browsers contact it and it may set cookies, so a consent message and an updated privacy page are required ([`26-ads.md`](26-ads.md), section 4). Hero and inline video embeds (YouTube-nocookie/Vimeo DNT) load only after an explicit reader click; uploaded and direct video files load on click. (Cloudflare may process technical logs per its terms; disclose in privacy policy as appropriate.) Editorial trending is selected by editors, never computed from reader behavior.
- Contact form submissions contain name/email/subject/message and consent. They are stored in PostgreSQL and visible to admins only. Do not send to third parties unless SMTP notification is enabled; then document the email provider.
- Privacy policy page should describe what is collected (server/Cloudflare logs, contact form data), why, and how to contact the site. Have the owner review the Arabic policy text before launch; the builder provides a structured draft, not legal advice.
- Backups contain contact form data and staff data; protect encryption and access accordingly. Retention of form submissions: keep until admin deletes; add a cleanup/retention policy post-launch if needed.
- Media/EXIF: strip location metadata if sources need protection; check sharp/Payload behavior and add if required.

## 9. Dependency and supply-chain hygiene

- Commit lockfile; Docker builds use `--frozen-lockfile`.
- Install only from official npm registry; no unknown packages.
- Before launch: `pnpm audit` (or current equivalent) for production dependencies; fix critical/high issues; record remaining accepted risks. Also `pnpm outdated` review.
- Pin Docker base images by version tag; optionally by digest for reproducibility. Rebuild monthly for base image security patches and Payload/Next patch releases after re-check.
- Do not run `pnpm` scripts from untrusted packages; review dependency additions.
- Rootless Docker or non-root app user: app image runs as `nextjs` non-root; Caddy/Postgres official images run their standard users. Docker daemon access is root-equivalent, so only the owner/ops have SSH.

## 10. Logging and monitoring for security

- Caddy access logs include timestamp, client IP (Cloudflare real IP if trusted proxies configured), method, path, status, latency, user-agent. No query secrets: preview URLs may contain a secret; configure Caddy log redaction or avoid logging query strings for `/next/preview` (Caddy `log_skip` or redact query). Verify at build.
- App logs: startup, purge failures, auth errors (without passwords), unhandled errors. Avoid logging request bodies.
- Alerts: site down (uptime monitor hitting a `/api/health` or home endpoint; prefer a small health route with no secrets and no-cache), disk >75%/90%, CPU sustained high, backup failure (heartbeat), repeated purge failures, TLS certificate expiry, container restart loop.
- `GET /api/health` now checks PostgreSQL with a short `SELECT 1` timeout and returns 200/503 with `Cache-Control: no-store`; it logs only a generic failure message.
- Review admin login failures/lockouts periodically.
- Log retention: Docker json-file rotation (10 MB x 5) and Caddy log rolling (e.g. 50 MB x 5) keep disk bounded. Do not retain logs forever in v1.

## 11. Incident quick checklist

1. **Suspected staff account compromise:** change password, terminate sessions (Payload logout/session invalidation or rotate `PAYLOAD_SECRET` to invalidate all sessions), review revisions/articles/redirects/users, check recent logins, enable Access if not already, rotate preview secret.
2. **Defacement/XSS:** unpublish affected content, add/purge redirects, inspect Lexical/redirect/media for injection, purge all Cloudflare, check admin users/sessions, preserve logs, patch cause.
3. **Secret leak:** rotate affected secrets, restart app, update backup env if bucket keys, check usage/audit logs, remove secret from git history if committed (rewrite history only with owner awareness).
4. **VPS lost:** provision new VPS, restore restic snapshot (DB dump + media), deploy latest image/code, restore env (owner-held), update DNS if IP changed, verify checksums/counts, run smoke tests.
5. **Malicious upload/spam:** remove media if possible (admin access), block IP/rate limit at Cloudflare, review form submissions, tighten validation.
6. **Backup failure:** check timer logs, disk, bucket credentials, network; run manually; do not ignore.

Record incidents and fixes in the ops log; add docs updates so the failure cannot silently recur.

## 12. Launch security gates

- [ ] Permission test suite passes (see permissions doc).
- [ ] No secrets in repo, image, client bundle, or docs (`grep` checks + manual review).
- [ ] SSH key-only; firewall 22/80/443 only; postgres/app ports not published; DB unreachable externally (test from another host).
- [ ] Cloudflare Full (strict), HTTPS redirect, HSTS appropriate, TLS cert valid.
- [ ] Security headers verified; CSP report-only or enforced (documented).
- [ ] Login rate limit + Payload lockout tested; strong admin password set.
- [ ] Upload restrictions tested (SVG, oversized file, fake extension rejected).
- [ ] Admin/API not cached; robots rules verified; thin tag hubs and empty `/trending` are `noindex, follow`; no public engagement counters.
- [ ] Flags cannot bypass access control; `design-settings`/`feature-flags`/tag metadata updates are admin-only; CSP style method for design CSS variables tested.
- [ ] Backups running + restore drill passed; restic password stored off VPS.
- [ ] `pnpm audit` reviewed; critical/high resolved or accepted with reason.
- [ ] Privacy policy page published (owner-reviewed).
- [ ] Optional Cloudflare Access decision recorded (enabled or deferred with reason).
