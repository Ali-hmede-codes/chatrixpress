# ChatrixPress VPS deployment

This repository can be deployed to a fresh Ubuntu/Debian VPS with two scripts:

- `setup.sh` — first-time installation. Installs Docker and the needed Linux packages, configures the firewall/swap, creates secrets, builds the app, starts PostgreSQL, runs migrations, creates the first admin, and starts the site behind Caddy with automatic HTTPS (or behind an existing host nginx when `WEB_SERVER_MODE=nginx`).
- `update.sh` — pulls the latest GitHub code, makes a PostgreSQL backup, rebuilds the images, runs new migrations, restarts the app, and checks health.

GitHub repository:

```text
https://github.com/Ali-hmede-codes/chatrixpress
```

## Before you start

1. Point your domain (for example `news.example.com`) to the VPS with an `A` record.
2. Open inbound ports `80` and `443` in your VPS provider firewall.
3. If the VPS already runs nginx/apache using ports 80/443, stop it first (Caddy mode) or use `WEB_SERVER_MODE=nginx` for coexistence mode. `setup.sh` deliberately does **not** kill an existing web server. It stops with a clear error if port 80 or 443 is busy in Caddy mode.
4. The repository is currently private. On the VPS, clone it with your GitHub account/token or a deploy key:

```bash
sudo apt-get update
sudo apt-get install -y git
sudo git clone https://github.com/Ali-hmede-codes/chatrixpress.git /srv/chatrixpress/app
cd /srv/chatrixpress/app
```

If you make the repository public, the same clone command works without GitHub credentials.

### Private-repository authentication on the VPS

If the clone asks for a password or fails, use one of these:

**Option A — read-only deploy key (recommended):**

```bash
sudo ssh-keygen -t ed25519 -C "chatrixpress-vps" -f /root/.ssh/chatrixpress_deploy -N ""
sudo cat /root/.ssh/chatrixpress_deploy.pub
```

Add that public key in GitHub: repository → **Settings → Deploy keys → Add deploy key** (read-only). Then:

```bash
sudo env GIT_SSH_COMMAND='ssh -i /root/.ssh/chatrixpress_deploy' \
  git clone git@github.com:Ali-hmede-codes/chatrixpress.git /srv/chatrixpress/app
cd /srv/chatrixpress/app
sudo git config core.sshCommand 'ssh -i /root/.ssh/chatrixpress_deploy'
```

**Option B — HTTPS token:** use your GitHub username and a fine-grained personal access token as the password when cloning. The token needs read access to the `chatrixpress` repository.

After either option, `update.sh` can fetch from `origin` without extra setup.

## First-time setup (from a bare VPS)

Run as root:

```bash
cd /srv/chatrixpress/app
sudo bash setup.sh
```

`setup.sh` downloads and installs everything on the VPS (Node does **not** need to be installed on the host; it runs inside Docker). It installs:

- Docker Engine + Docker Compose plugin from Docker's official Ubuntu/Debian repository;
- `git`, `curl`, `openssl`, `ufw` and base certificates;
- a 2 GB swap file automatically on VPS hosts with less than 4 GB RAM (when disk space allows);
- UFW rules for the detected SSH port plus 80/443;
- `/srv/chatrixpress/media`, backups, generated secrets and the SQL database.

It asks for:

- your public domain;
- the Let's Encrypt email address (defaults to `admin@<domain>`).

For a fully non-interactive install, provide the values through the environment:

```bash
cd /srv/chatrixpress/app
sudo -E SITE_DOMAIN=news.example.com ACME_EMAIL=admin@example.com \
  ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='a-long-strong-password' \
  bash setup.sh
```

Optional switches: `SETUP_FIREWALL=0` and `SETUP_SWAP=0` skip those host steps. `SITE_TIMEZONE` defaults to `Asia/Beirut` (Lebanon).

Then it:

1. creates a private `.env` with random `PAYLOAD_SECRET`, `PREVIEW_SECRET`, database password and other settings;
2. builds `chatrixpress-app` and `chatrixpress-migrator` images;
3. starts PostgreSQL 18.7 and waits for it to be ready;
4. applies all Payload migrations;
5. creates the first admin account using a generated password;
6. starts the app and Caddy;
7. checks `/api/health` and HTTPS.

At the end it prints the site URL, admin URL, admin email, and the admin-password file. The password is also printed once on the first run. Save it immediately.

## Existing web server / existing site

The default setup uses Caddy directly on ports 80 and 443. If nginx is already serving another site on this VPS, `setup.sh` will stop with:

```text
Port 80 or 443 is already in use by another web server ...
```

Choose one path:

- **Fresh server / old site no longer needed:** stop the old server, then re-run setup:

  ```bash
  sudo systemctl disable --now nginx
  cd /srv/chatrixpress/app
  sudo bash setup.sh
  ```

- **Keep the existing nginx site:** use the built-in Nginx mode. Set these values in `.env` (or in the first-run environment):

  ```dotenv
  WEB_SERVER_MODE=nginx
  APP_HOST_PORT=4100
  ```

  Then re-run `sudo bash setup.sh`. In this mode Caddy is **not** started; the app is published only on `127.0.0.1:4100`, and setup writes two Nginx snippets:

  ```text
  /srv/chatrixpress/nginx/chatrixpress.conf
  /srv/chatrixpress/nginx/chatrixpress-cloudpanel.locations.conf
  ```

  - On plain Nginx, use the full server block from `chatrixpress.conf`; replace the certificate paths with your real files.
  - On **CloudPanel**, create the site and its SSL certificate in the panel first, then paste the location blocks from `chatrixpress-cloudpanel.locations.conf` into the site's HTTPS Vhost editor (Sites → your site → Vhost), replacing the static `location /` rules for that domain.

  The certificate must be issued by your panel/certbot; setup does not modify your host Nginx configuration. This keeps existing sites such as `alburkan.chatrix.vip` running.

  To switch an existing Caddy deployment to Nginx mode later, edit `.env`, re-run `sudo bash setup.sh`, and configure Nginx. To switch back to Caddy, set `WEB_SERVER_MODE=caddy` and re-run setup (stop Nginx first if it owns ports 80/443).

## Updating

From the repo directory:

```bash
cd /srv/chatrixpress/app
sudo bash update.sh
```

Steps performed:

1. checks the repository is clean and has an `origin` remote;
2. fetches and fast-forwards the current branch;
3. takes and verifies a PostgreSQL custom-format dump under `/srv/chatrixpress/backups/predeploy/`;
4. builds new `app` and `migrator` images tagged with the new commit;
5. runs Payload migrations;
6. restarts `app` and `caddy` with the new image;
7. waits for the app health check;
8. writes the deployed version and prints a rollback command.

Options:

```bash
sudo bash update.sh --force      # redeploy even if already on the current commit
sudo bash update.sh --no-backup  # skip the pre-deploy database dump
sudo bash update.sh --help
```

The update never deletes PostgreSQL data or the media directory. The database dump is local; keep an off-site backup before real launch.

## Google Search Console says "Couldn't fetch"

```bash
bash check-google.sh                    # on the VPS, uses the domain from .env
bash check-google.sh news.example.com   # from any computer
```

It downloads `robots.txt` and both sitemaps the way Google does and says what is wrong: DNS, SSL, a firewall or Cloudflare bot protection, nginx serving `.txt`/`.xml` files itself, or a wrong `NEXT_PUBLIC_SERVER_URL`. `update.sh` runs it after each deploy.

When everything is OK, remove the old sitemap entries in Search Console, submit `sitemap.xml` and `news-sitemap.xml` again, and request a recrawl under **Settings → robots.txt**. Google shows its last attempt until it tries again, so the message can stay for a few days.

## Rollback

The update script prints the previous version. If the new code has a problem and the migration is backward-compatible:

```bash
cd /srv/chatrixpress/app
sed -i 's/^APP_VERSION=.*/APP_VERSION=<previous-version>/' .env
APP_VERSION=<previous-version> docker compose -f compose.yaml --project-directory . up -d app caddy
```

If a migration is not backward-compatible, restore the matching dump from `/srv/chatrixpress/backups/predeploy/`. Restore only in a planned maintenance window.

## Useful commands

```bash
cd /srv/chatrixpress/app
docker compose ps
docker compose logs -f app
docker compose logs -f caddy
docker compose logs --tail=100 postgres
docker compose exec app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1))"
```

Re-running `sudo bash setup.sh` is safe: it reuses `.env`, existing media and existing users.

## Where things live

| Path | Purpose |
| --- | --- |
| `/srv/chatrixpress/app` | Git checkout |
| `/srv/chatrixpress/media` | Persistent images and videos (`/data/media` in the app) |
| `/srv/chatrixpress/backups/predeploy` | Local pre-update PostgreSQL dumps |
| `/srv/chatrixpress/bootstrap.env` | Root-only first-admin bootstrap values |
| `/srv/chatrixpress/app/.env` | Root-only production secrets (ignored by Git) |
| `/srv/chatrixpress/deployed-version` | Last successfully deployed version |
| `/srv/chatrixpress/nginx/chatrixpress.conf` | Generated reverse-proxy snippet when `WEB_SERVER_MODE=nginx` |
| `/srv/chatrixpress/nginx/chatrixpress-cloudpanel.locations.conf` | CloudPanel Vhost location snippet when `WEB_SERVER_MODE=nginx` |

Backups and Cloudflare setup are still incomplete compared with the production checklist in [`docs/13-deployment-and-operations.md`](docs/13-deployment-and-operations.md). Add an encrypted off-site backup before a real public launch.
