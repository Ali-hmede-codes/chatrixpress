#!/usr/bin/env bash
#
# ChatrixPress VPS updater.
#
# Pulls the current Git branch, builds new images, backs up PostgreSQL,
# applies new migrations, restarts app (and Caddy in caddy mode), and waits
# for the health check.
# It never deletes the database or the media directory.
#
# Run from the cloned repo:
#   sudo bash update.sh
#   sudo bash update.sh --force
#   sudo bash update.sh --no-backup

set -Eeuo pipefail
IFS=$'\n\t'
umask 022

REPO_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd -P)"
STATE_DIR="${CHATRIXPRESS_STATE_DIR:-/srv/chatrixpress}"
ENV_FILE="${REPO_DIR}/.env"
DEPLOYED_FILE="${STATE_DIR}/deployed-version"
LOCK_FILE="${STATE_DIR}/deploy.lock"

FORCE=0
NO_BACKUP=0

usage() {
  cat <<'EOF'
Usage: sudo bash update.sh [options]

Options:
  --force      Rebuild/redeploy even when the checkout is already deployed.
  --no-backup  Skip the PostgreSQL pre-deploy dump (not recommended).
  -h, --help   Show this help.

Environment:
  CHATRIXPRESS_STATE_DIR=/srv/chatrixpress
EOF
}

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
  printf '\n\033[1;31mUpdate failed\033[0m at line %s (exit %s).\n' "${BASH_LINENO[0]:-?}" "${exit_code}" >&2
  exit "${exit_code}"
}
trap on_error ERR

env_value() {
  local key="$1"
  local file="$2"
  sed -n "s/^${key}=//p" "$file" | tail -n 1
}

compose() {
  docker compose "${COMPOSE_FILES[@]}" --project-directory "${REPO_DIR}" "$@"
}

while (( $# > 0 )); do
  case "$1" in
    --force) FORCE=1 ;;
    --no-backup) NO_BACKUP=1 ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
  shift
done

if [[ "${EUID}" -ne 0 ]]; then
  if command -v sudo >/dev/null 2>&1; then
    exec sudo -E bash "${REPO_DIR}/update.sh" "$@"
  fi
  die "Run this script as root (or with sudo)."
fi

[[ -f "${REPO_DIR}/compose.yaml" ]] || die "Run update.sh from the ChatrixPress repo checkout."
[[ -f "${ENV_FILE}" ]] || die "${ENV_FILE} is missing. Run setup.sh first."
[[ -d "${REPO_DIR}/.git" ]] || die "This checkout is not a Git repository. Clone it from GitHub before updating."

command -v git >/dev/null 2>&1 || die "git is not installed. Run setup.sh first."
command -v docker >/dev/null 2>&1 || die "Docker is not installed. Run setup.sh first."
docker compose version >/dev/null 2>&1 || die "Docker Compose is not available. Run setup.sh first."

install -d -m 700 "${STATE_DIR}" "${STATE_DIR}/backups" "${STATE_DIR}/backups/predeploy"
exec 9>"${LOCK_FILE}"
if ! flock -n 9; then
  die "Another ChatrixPress setup or update is already running."
fi

SITE_DOMAIN="$(env_value SITE_DOMAIN "${ENV_FILE}")"
POSTGRES_USER="$(env_value POSTGRES_USER "${ENV_FILE}")"
POSTGRES_DB="$(env_value POSTGRES_DB "${ENV_FILE}")"
ENV_VERSION="$(env_value APP_VERSION "${ENV_FILE}")"
WEB_SERVER_MODE="$(env_value WEB_SERVER_MODE "${ENV_FILE}")"
APP_HOST_PORT="$(env_value APP_HOST_PORT "${ENV_FILE}")"

[[ -n "${SITE_DOMAIN}" ]] || die "SITE_DOMAIN is missing from ${ENV_FILE}."
[[ -n "${POSTGRES_USER}" ]] || die "POSTGRES_USER is missing from ${ENV_FILE}."
[[ -n "${POSTGRES_DB}" ]] || die "POSTGRES_DB is missing from ${ENV_FILE}."
ENV_VERSION="${ENV_VERSION:-local}"
WEB_SERVER_MODE="${WEB_SERVER_MODE:-caddy}"
APP_HOST_PORT="${APP_HOST_PORT:-4100}"
case "${WEB_SERVER_MODE}" in
  caddy|nginx) ;;
  *) die "WEB_SERVER_MODE must be caddy or nginx (got: ${WEB_SERVER_MODE})." ;;
esac
[[ "${APP_HOST_PORT}" =~ ^[0-9]+$ ]] || die "APP_HOST_PORT must be numeric."

COMPOSE_FILES=(-f "${REPO_DIR}/compose.yaml")
if [[ "${WEB_SERVER_MODE}" == "nginx" ]]; then
  [[ -f "${REPO_DIR}/compose.nginx.yaml" ]] || die "compose.nginx.yaml is missing."
  COMPOSE_FILES+=(-f "${REPO_DIR}/compose.nginx.yaml")
fi

cd "${REPO_DIR}"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "Not a Git working tree."
git remote get-url origin >/dev/null 2>&1 || die "No Git remote named origin. Add the GitHub remote first."

if ! git diff --quiet || ! git diff --cached --quiet; then
  die "The repository has uncommitted tracked changes. Commit or remove them before updating."
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
[[ "${branch}" != "HEAD" ]] || die "The repo is in detached-HEAD state. Check out a branch first."
upstream="$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)"
[[ -n "${upstream}" ]] || die "Branch '${branch}' has no upstream. Run: git branch --set-upstream-to=origin/${branch}"

log "Fetching latest code from origin"
git fetch --prune origin

local_sha="$(git rev-parse HEAD)"
remote_sha="$(git rev-parse "${upstream}")"
local_version="$(git rev-parse --short=12 "${local_sha}")"
remote_version="$(git rev-parse --short=12 "${remote_sha}")"
deployed_version="$(cat "${DEPLOYED_FILE}" 2>/dev/null || true)"

if [[ "${FORCE}" != "1" && "${local_sha}" == "${remote_sha}" && "${deployed_version}" == "${remote_version}" && "${ENV_VERSION}" == "${remote_version}" ]]; then
  log "Already up to date (version ${remote_version}); nothing to deploy"
  exit 0
fi

log "Update available: ${local_version} -> ${remote_version}"

wait_for_postgres() {
  for _ in $(seq 1 60); do
    if compose exec -T postgres pg_isready -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  die "PostgreSQL did not become ready in time."
}

wait_for_app() {
  for _ in $(seq 1 90); do
    if compose exec -T app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  compose logs --tail=120 app || true
  return 1
}

backup_database() {
  local stamp dump
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  dump="${STATE_DIR}/backups/predeploy/chatrixpress-${stamp}.dump"
  log "Taking a pre-deploy PostgreSQL backup"
  compose up -d postgres
  wait_for_postgres
  umask 077
  compose exec -T postgres pg_dump -U "${POSTGRES_USER}" -Fc -d "${POSTGRES_DB}" > "${dump}"
  if [[ ! -s "${dump}" ]] || ! compose exec -T postgres pg_restore -l < "${dump}" >/dev/null; then
    umask 022
    die "Pre-deploy PostgreSQL backup verification failed; aborting update."
  fi
  chmod 600 "${dump}"
  umask 022
  log "Backup saved and verified: ${dump}"
}

if [[ "${NO_BACKUP}" != "1" ]]; then
  backup_database
else
  warn "Skipping the pre-deploy database backup because --no-backup was passed."
fi

if [[ "${local_sha}" != "${remote_sha}" ]]; then
  log "Pulling ${upstream} (fast-forward only)"
  git merge --ff-only "${upstream}"
else
  log "Local checkout already matches ${upstream}; redeploying local state"
fi

new_version="$(git rev-parse --short=12 HEAD)"
previous_version="${ENV_VERSION}"
printf '%s\n' "${previous_version}" > "${STATE_DIR}/previous-version"

log "Building images for version ${new_version}"
APP_VERSION="${new_version}" compose build app migrator

log "Applying database migrations"
APP_VERSION="${new_version}" compose --profile tools run --rm --no-deps migrator npm run migrate

if grep -q '^APP_VERSION=' "${ENV_FILE}"; then
  sed -i "s/^APP_VERSION=.*/APP_VERSION=${new_version}/" "${ENV_FILE}"
else
  printf '\nAPP_VERSION=%s\n' "${new_version}" >> "${ENV_FILE}"
fi
chmod 600 "${ENV_FILE}"

if [[ "${WEB_SERVER_MODE}" == "nginx" ]]; then
  log "Restarting app for existing Nginx mode with version ${new_version}"
  APP_VERSION="${new_version}" compose --profile caddy stop caddy >/dev/null 2>&1 || true
  APP_VERSION="${new_version}" compose up -d app
else
  log "Restarting app and Caddy with version ${new_version}"
  APP_VERSION="${new_version}" compose up -d app caddy
fi

if ! wait_for_app; then
  die "The new app did not become healthy. Old container logs were printed above; inspect with: docker compose logs app"
fi

printf '%s\n' "${new_version}" > "${DEPLOYED_FILE}"
chmod 600 "${DEPLOYED_FILE}"

if curl -fsS --max-time 10 "https://${SITE_DOMAIN}/api/health" >/dev/null 2>&1; then
  log "HTTPS health check passed"
  # Report only: a Search Console problem must not fail a healthy deploy.
  bash "${REPO_DIR}/check-google.sh" "${SITE_DOMAIN}" || true
else
  warn "Local app is healthy, but https://${SITE_DOMAIN}/api/health is not reachable yet."
fi

log "Update complete: ${previous_version} -> ${new_version}"
if [[ "${WEB_SERVER_MODE}" == "nginx" ]]; then
  rollback_compose="docker compose -f \"${REPO_DIR}/compose.yaml\" -f \"${REPO_DIR}/compose.nginx.yaml\" --project-directory \"${REPO_DIR}\" up -d app"
else
  rollback_compose="docker compose -f \"${REPO_DIR}/compose.yaml\" --project-directory \"${REPO_DIR}\" up -d app caddy"
fi
cat <<EOF

Version: ${new_version}
Previous version: ${previous_version}
Mode: ${WEB_SERVER_MODE}
Repo: ${REPO_DIR}

Rollback (only if the new database migration is backward-compatible):
  sed -i 's/^APP_VERSION=.*/APP_VERSION=${previous_version}/' "${ENV_FILE}"
  APP_VERSION=${previous_version} ${rollback_compose}

If a migration is incompatible, restore the matching pre-deploy dump from:
  ${STATE_DIR}/backups/predeploy
EOF
