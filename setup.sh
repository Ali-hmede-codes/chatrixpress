#!/usr/bin/env bash
#
# ChatrixPress first-time VPS setup (Ubuntu/Debian).
#
# Installs Docker Engine + Compose, configures the host, generates secrets,
# builds the app, starts PostgreSQL, applies migrations, creates the first
# admin, and starts ChatrixPress behind Caddy with automatic HTTPS.
#
# Run from a cloned repo:
#   sudo bash setup.sh
#
# Optional environment overrides:
#   SITE_DOMAIN=news.example.com
#   ACME_EMAIL=admin@example.com
#   ADMIN_NAME="مدير الموقع"
#   ADMIN_EMAIL=admin@example.com
#   ADMIN_PASSWORD="a-long-password"
#   SETUP_FIREWALL=0
#   SETUP_SWAP=0
#   CHATRIXPRESS_STATE_DIR=/srv/chatrixpress

set -Eeuo pipefail
IFS=$'\n\t'
umask 022

REPO_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd -P)"
STATE_DIR="${CHATRIXPRESS_STATE_DIR:-/srv/chatrixpress}"
ENV_FILE="${REPO_DIR}/.env"
BOOTSTRAP_ENV_FILE="${STATE_DIR}/bootstrap.env"
DEPLOYED_FILE="${STATE_DIR}/deployed-version"
LOCK_FILE="${STATE_DIR}/deploy.lock"

SITE_DOMAIN="${SITE_DOMAIN:-}"
ACME_EMAIL="${ACME_EMAIL:-}"
ADMIN_NAME="${ADMIN_NAME:-}"
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"
SITE_TIMEZONE="${SITE_TIMEZONE:-UTC}"
SITE_OG_LOCALE="${SITE_OG_LOCALE:-}"
BREAKING_WINDOW_HOURS="${BREAKING_WINDOW_HOURS:-24}"
CLOUDFLARE_PURGE_ENABLED="${CLOUDFLARE_PURGE_ENABLED:-false}"
CLOUDFLARE_ZONE_ID="${CLOUDFLARE_ZONE_ID:-}"
CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-}"
SETUP_FIREWALL="${SETUP_FIREWALL:-1}"
SETUP_SWAP="${SETUP_SWAP:-1}"

FIRST_ENV_RUN=0
ADMIN_CREDENTIALS_CREATED=0

log() {
  printf '\n\033[1;36m==> %s\033[0m\n' "$*"
}

warn() {
  printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2
}

die() {
  printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2
  exit 1
}

on_error() {
  local exit_code=$?
  trap - ERR
  printf '\n\033[1;31mSetup failed\033[0m at line %s (exit %s).\n' "${BASH_LINENO[0]:-?}" "${exit_code}" >&2
  exit "${exit_code}"
}
trap on_error ERR

env_value() {
  local key="$1"
  local file="$2"
  sed -n "s/^${key}=//p" "$file" | tail -n 1
}

if [[ "${EUID}" -ne 0 ]]; then
  if command -v sudo >/dev/null 2>&1; then
    exec sudo -E bash "${REPO_DIR}/setup.sh" "$@"
  fi
  die "Run this script as root (or with sudo)."
fi

[[ -f "${REPO_DIR}/compose.yaml" ]] || die "compose.yaml was not found next to setup.sh. Run setup.sh from the ChatrixPress repo checkout."
[[ -d "${REPO_DIR}/backend" && -f "${REPO_DIR}/backend/Dockerfile" ]] || die "The backend application directory is missing. Clone the complete repository first."

command -v apt-get >/dev/null 2>&1 || die "This installer supports Ubuntu/Debian (apt-get) only."

install -d -m 755 "${STATE_DIR}"
install -d -m 700 "${STATE_DIR}/backups" "${STATE_DIR}/backups/predeploy"
exec 9>"${LOCK_FILE}"
if ! flock -n 9; then
  die "Another ChatrixPress setup or update is already running."
fi

log "Installing base packages"
export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a
apt-get update -y
apt-get install -y --no-install-recommends ca-certificates curl gnupg git openssl ufw

install_docker() {
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    systemctl enable --now docker >/dev/null 2>&1 || true
    log "Docker already installed: $(docker --version)"
    return 0
  fi

  # shellcheck disable=SC1091
  source /etc/os-release
  case "${ID:-}" in
    ubuntu|debian) ;;
    *) die "Docker installation supports Ubuntu or Debian only (detected: ${ID:-unknown})." ;;
  esac
  [[ -n "${VERSION_CODENAME:-}" ]] || die "Could not detect VERSION_CODENAME from /etc/os-release."

  log "Installing Docker Engine and Compose plugin"
  install -m 0755 -d /etc/apt/keyrings
  if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
    curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
  fi

  local arch
  arch="$(dpkg --print-architecture)"
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/%s %s stable\n' \
    "${arch}" "${ID}" "${VERSION_CODENAME}" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
  docker info >/dev/null 2>&1 || die "Docker was installed but the daemon is not running."
  log "Docker installed: $(docker --version)"
}

configure_swap() {
  if [[ "${SETUP_SWAP}" != "1" ]]; then
    log "Skipping swap setup"
    return 0
  fi
  if swapon --show 2>/dev/null | grep -q .; then
    log "Swap already configured"
    return 0
  fi

  local mem_kb avail_kb
  mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
  avail_kb="$(df -Pk / | awk 'NR==2 {print $4}')"
  if (( mem_kb >= 4096 * 1024 )); then
    log "Memory is sufficient; swap not needed"
    return 0
  fi
  if (( avail_kb < 8 * 1024 * 1024 )); then
    warn "Less than 8 GB free disk; skipping swap creation."
    return 0
  fi
  if [[ -e /swapfile ]]; then
    warn "/swapfile already exists but is not active; leaving it untouched."
    return 0
  fi

  log "Creating a 2 GB swap file"
  if ! fallocate -l 2G /swapfile 2>/dev/null; then
    dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  fi
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  if ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
}

configure_firewall() {
  if [[ "${SETUP_FIREWALL}" != "1" ]]; then
    log "Skipping UFW setup (SETUP_FIREWALL=${SETUP_FIREWALL})"
    return 0
  fi

  log "Configuring UFW (SSH + HTTP/HTTPS)"
  local ssh_ports=()
  if [[ -n "${SSH_CONNECTION:-}" ]]; then
    ssh_ports+=("${SSH_CONNECTION##* }")
  fi
  if command -v sshd >/dev/null 2>&1; then
    while read -r detected_port; do
      [[ -n "${detected_port}" ]] && ssh_ports+=("${detected_port}")
    done < <(sshd -T 2>/dev/null | awk '$1 == "port" {print $2}' | sort -u)
  fi
  if (( ${#ssh_ports[@]} == 0 )); then
    ssh_ports+=(22)
  fi

  local port
  while read -r port; do
    [[ -n "${port}" ]] && ufw allow "${port}/tcp" >/dev/null
  done < <(printf '%s\n' "${ssh_ports[@]}" | sort -u)
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  ufw allow 443/udp >/dev/null
  if ! ufw status | grep -q '^Status: active'; then
    ufw default deny incoming
    ufw default allow outgoing
  fi
  ufw --force enable
}

validate_domain() {
  local domain="$1"
  [[ "${domain}" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] || die "Invalid SITE_DOMAIN: ${domain}"
  [[ "${domain}" == *.* ]] || die "SITE_DOMAIN must be a public hostname such as news.example.com."
}

validate_email() {
  local email="$1"
  local label="$2"
  [[ "${email}" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] || die "Invalid ${label}: ${email}"
}

create_env_file() {
  if [[ -f "${ENV_FILE}" ]]; then
    log "Using existing ${ENV_FILE}"
    return 0
  fi
  FIRST_ENV_RUN=1

  log "Configuring the production environment"
  if [[ -z "${SITE_DOMAIN}" ]]; then
    [[ -t 0 ]] || die "SITE_DOMAIN is required when stdin is not interactive. Example: sudo -E SITE_DOMAIN=news.example.com bash setup.sh"
    read -r -p "Public domain (for example news.example.com): " SITE_DOMAIN
  fi
  SITE_DOMAIN="$(printf '%s' "${SITE_DOMAIN}" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')"
  validate_domain "${SITE_DOMAIN}"
  if [[ -z "${ACME_EMAIL}" ]]; then
    if [[ -t 0 ]]; then
      read -r -p "Let's Encrypt email [admin@${SITE_DOMAIN}]: " ACME_EMAIL
    fi
    ACME_EMAIL="${ACME_EMAIL:-admin@${SITE_DOMAIN}}"
  fi
  validate_email "${ACME_EMAIL}" "ACME_EMAIL"
  validate_email "${ADMIN_EMAIL:-admin@${SITE_DOMAIN}}" "ADMIN_EMAIL"

  local app_version
  app_version="$(git -C "${REPO_DIR}" rev-parse --short=12 HEAD 2>/dev/null || date -u +%Y%m%d%H%M%S)"
  local next_public_url="https://${SITE_DOMAIN}"
  local payload_secret preview_secret postgres_password
  payload_secret="$(openssl rand -hex 48)"
  preview_secret="$(openssl rand -hex 24)"
  postgres_password="$(openssl rand -hex 24)"

  umask 077
  cat > "${ENV_FILE}" <<EOF
# Generated by setup.sh on $(date -u +%Y-%m-%dT%H:%M:%SZ)
# Keep this file private. It is ignored by Git.
SITE_DOMAIN=${SITE_DOMAIN}
ACME_EMAIL=${ACME_EMAIL}
NEXT_PUBLIC_SERVER_URL=${next_public_url}
APP_VERSION=${app_version}

NODE_ENV=production
PAYLOAD_SECRET=${payload_secret}
PREVIEW_SECRET=${preview_secret}
DATABASE_URI=postgresql://chatrixpress:${postgres_password}@postgres:5432/chatrixpress
MEDIA_DIR=/data/media
MEDIA_HOST_PATH=${STATE_DIR}/media
SITE_TIMEZONE=${SITE_TIMEZONE}
SITE_OG_LOCALE=${SITE_OG_LOCALE}
BREAKING_WINDOW_HOURS=${BREAKING_WINDOW_HOURS}

POSTGRES_USER=chatrixpress
POSTGRES_PASSWORD=${postgres_password}
POSTGRES_DB=chatrixpress

CLOUDFLARE_PURGE_ENABLED=${CLOUDFLARE_PURGE_ENABLED}
CLOUDFLARE_ZONE_ID=${CLOUDFLARE_ZONE_ID}
CLOUDFLARE_API_TOKEN=${CLOUDFLARE_API_TOKEN}
EOF
  chmod 600 "${ENV_FILE}"
  umask 022
}

load_env_file() {
  if grep -q 'replace-me' "${ENV_FILE}"; then
    die "${ENV_FILE} still contains replace-me placeholders. Replace them with real values or start setup with no .env file."
  fi
  SITE_DOMAIN="$(env_value SITE_DOMAIN "${ENV_FILE}")"
  ACME_EMAIL="$(env_value ACME_EMAIL "${ENV_FILE}")"
  APP_VERSION="$(env_value APP_VERSION "${ENV_FILE}")"
  POSTGRES_USER="$(env_value POSTGRES_USER "${ENV_FILE}")"
  POSTGRES_DB="$(env_value POSTGRES_DB "${ENV_FILE}")"
  MEDIA_HOST_PATH="$(env_value MEDIA_HOST_PATH "${ENV_FILE}")"

  validate_domain "${SITE_DOMAIN}"
  validate_email "${ACME_EMAIL}" "ACME_EMAIL"
  local key
  for key in NEXT_PUBLIC_SERVER_URL PAYLOAD_SECRET PREVIEW_SECRET DATABASE_URI POSTGRES_USER POSTGRES_PASSWORD POSTGRES_DB MEDIA_HOST_PATH; do
    [[ -n "$(env_value "${key}" "${ENV_FILE}")" ]] || die "Missing or empty ${key} in ${ENV_FILE}."
  done
  APP_VERSION="${APP_VERSION:-local}"
}

create_bootstrap_admin_file() {
  if [[ -f "${BOOTSTRAP_ENV_FILE}" ]]; then
    log "Using existing admin bootstrap file"
    return 0
  fi
  if [[ "${FIRST_ENV_RUN}" != "1" && -z "${ADMIN_EMAIL}" && -z "${ADMIN_PASSWORD}" ]]; then
    warn "No ${BOOTSTRAP_ENV_FILE}. If the database already has users, the first admin is skipped."
    return 0
  fi

  ADMIN_EMAIL="${ADMIN_EMAIL:-admin@${SITE_DOMAIN}}"
  validate_email "${ADMIN_EMAIL}" "ADMIN_EMAIL"
  ADMIN_NAME="${ADMIN_NAME:-مدير الموقع}"
  if [[ -z "${ADMIN_PASSWORD}" ]]; then
    ADMIN_PASSWORD="$(openssl rand -hex 16)"
  fi
  if (( ${#ADMIN_PASSWORD} < 12 )); then
    die "ADMIN_PASSWORD must be at least 12 characters."
  fi

  umask 077
  cat > "${BOOTSTRAP_ENV_FILE}" <<EOF
ADMIN_NAME=${ADMIN_NAME}
ADMIN_EMAIL=${ADMIN_EMAIL}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
EOF
  chmod 600 "${BOOTSTRAP_ENV_FILE}"
  umask 022
  ADMIN_CREDENTIALS_CREATED=1
}

check_web_ports() {
  if docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" ps --status running --services 2>/dev/null | grep -qx 'caddy'; then
    log "Existing ChatrixPress Caddy container is already using ports 80/443"
    return 0
  fi
  if command -v ss >/dev/null 2>&1 && ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq ':(80|443)$'; then
    die "Port 80 or 443 is already in use by another web server (for example nginx). Stop/remove it or point its config at ChatrixPress, then re-run setup.sh."
  fi
}

warn_if_dns_differs() {
  local resolved public_ip
  resolved="$(getent ahostsv4 "${SITE_DOMAIN}" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)"
  if [[ -z "${resolved}" ]]; then
    warn "DNS for ${SITE_DOMAIN} does not resolve yet. Caddy cannot issue TLS until the domain points to this server."
    return 0
  fi
  public_ip="$(curl -fsS --max-time 8 https://api.ipify.org 2>/dev/null || true)"
  if [[ -n "${public_ip}" && " ${resolved} " != *" ${public_ip} "* ]]; then
    warn "DNS for ${SITE_DOMAIN} resolves to [${resolved% }], but this server's public IPv4 is ${public_ip}. Ignore this if you use Cloudflare/a proxy."
  fi
}

wait_for_postgres() {
  for _ in $(seq 1 60); do
    if docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" \
      exec -T postgres pg_isready -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" logs --tail=80 postgres || true
  die "PostgreSQL did not become ready in time."
}

wait_for_app() {
  for _ in $(seq 1 90); do
    if docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" \
      exec -T app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" logs --tail=120 app || true
  die "The app did not become healthy in time."
}

wait_for_https() {
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 5 "https://${SITE_DOMAIN}/api/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 3
  done
  return 1
}

install_docker
configure_swap

create_env_file
load_env_file
create_bootstrap_admin_file

log "Preparing media and backup directories"
install -d -m 750 -o 1000 -g 1000 "${MEDIA_HOST_PATH}"
chown -R 1000:1000 "${MEDIA_HOST_PATH}"
install -d -m 700 "${STATE_DIR}/backups/predeploy"

check_web_ports
warn_if_dns_differs
configure_firewall

log "Building ChatrixPress images (version ${APP_VERSION})"
docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" \
  build --pull app migrator

log "Starting PostgreSQL"
docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" up -d postgres
wait_for_postgres

log "Applying database migrations"
docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" \
  --profile tools run --rm --no-deps migrator npm run migrate

if [[ -f "${BOOTSTRAP_ENV_FILE}" ]]; then
  ADMIN_NAME="$(env_value ADMIN_NAME "${BOOTSTRAP_ENV_FILE}")"
  ADMIN_EMAIL="$(env_value ADMIN_EMAIL "${BOOTSTRAP_ENV_FILE}")"
  ADMIN_PASSWORD="$(env_value ADMIN_PASSWORD "${BOOTSTRAP_ENV_FILE}")"
  export ADMIN_NAME ADMIN_EMAIL ADMIN_PASSWORD
  log "Checking the first admin account"
  docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" \
    --profile tools run --rm --no-deps \
    -e ADMIN_NAME -e ADMIN_EMAIL -e ADMIN_PASSWORD \
    migrator npm run bootstrap:admin
fi

log "Starting app and Caddy"
docker compose -f "${REPO_DIR}/compose.yaml" --project-directory "${REPO_DIR}" up -d app caddy
wait_for_app

if wait_for_https; then
  log "HTTPS health check passed"
else
  warn "Could not reach https://${SITE_DOMAIN}/api/health yet. Check that DNS points to this server and that ports 80/443 are open; Caddy will keep retrying TLS."
fi

printf '%s\n' "${APP_VERSION}" > "${DEPLOYED_FILE}"
chmod 600 "${DEPLOYED_FILE}"

log "ChatrixPress is ready"
cat <<EOF

Site:      https://${SITE_DOMAIN}
Admin:     https://${SITE_DOMAIN}/admin
Admin email: ${ADMIN_EMAIL:-see ${BOOTSTRAP_ENV_FILE}}
Admin password file: ${BOOTSTRAP_ENV_FILE}
Media:     ${MEDIA_HOST_PATH}
Backups:   ${STATE_DIR}/backups
Repo:      ${REPO_DIR}

Useful commands (from ${REPO_DIR}):
  docker compose ps
  docker compose logs -f app
  sudo ./update.sh
  sudo ./update.sh --force

Keep ${ENV_FILE} and ${BOOTSTRAP_ENV_FILE} private. Do not commit them.
EOF

if [[ "${ADMIN_CREDENTIALS_CREATED}" == "1" ]]; then
  printf '\n\033[1;33mFirst admin password (save it now): %s\033[0m\n' "${ADMIN_PASSWORD}"
fi
