#!/usr/bin/env bash
#
# Show what Google receives for robots.txt and the sitemaps on the live site.
# Read-only: it only downloads public files. Needs no root and no secrets.
#
#   bash check-google.sh                    # domain from .env
#   bash check-google.sh news.example.com   # any domain, from any computer

set -uo pipefail

REPO_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd -P)"
TARGET="${1:-}"
if [[ -z "${TARGET}" && -r "${REPO_DIR}/.env" ]]; then
  TARGET="$(sed -n 's/^SITE_DOMAIN=//p' "${REPO_DIR}/.env" | tail -n 1)"
fi
if [[ -z "${TARGET}" ]]; then
  printf 'Usage: bash check-google.sh your-domain.com\n' >&2
  exit 2
fi
case "${TARGET}" in
  http://*|https://*) BASE="${TARGET%/}" ;;
  *) BASE="https://${TARGET%/}" ;;
esac
HOST="${BASE#*://}"

GOOGLEBOT='Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
BODY="$(mktemp)"
ERR="$(mktemp)"
trap 'rm -f -- "${BODY:?}" "${ERR:?}"' EXIT
PROBLEMS=0

ok() { printf '  \033[1;32mOK\033[0m   %s\n' "$*"; }
bad() { printf '  \033[1;31mFAIL\033[0m %s\n' "$*"; PROBLEMS=$((PROBLEMS + 1)); }
note() { printf '       %s\n' "$*"; }

# fetch URL [extra curl options]: sets STATUS, TYPE, SECONDS_TAKEN, REDIRECT
fetch() {
  local url="$1"; shift
  local out
  : > "${BODY}"
  out="$(curl -sS --compressed --max-time 30 -A "${GOOGLEBOT}" -o "${BODY}" \
    -w '%{http_code}|%{content_type}|%{time_total}|%{redirect_url}' "$@" "${url}" 2>"${ERR}")" || true
  IFS='|' read -r STATUS TYPE SECONDS_TAKEN REDIRECT <<<"${out}"
}

explain() {
  case "${STATUS}" in
    000) note "No answer: $(head -n 1 "${ERR}")"
         note 'Check DNS, the SSL certificate, and that ports 80 and 443 are open.' ;;
    301|302|307|308) note "Redirects to ${REDIRECT}. Use that address in Search Console instead." ;;
    401|403|429) note 'Something in front of the site blocks bots: a firewall, or Cloudflare'
                 note 'bot protection (Security > Bots). Allow verified bots there.' ;;
    404) note 'The web server answers before the app does. In CloudPanel/nginx, remove rules'
         note 'that serve .txt or .xml files from disk so every path reaches the app.' ;;
    5??) note 'The app failed. See: docker compose logs --tail=100 app' ;;
  esac
}

check() {
  local path="$1" type="$2" start="$3"
  fetch "${BASE}${path}"
  if [[ "${STATUS}" != "200" ]]; then
    bad "${path}: HTTP ${STATUS}"
    explain
    return
  fi
  if [[ "${TYPE}" != *"${type}"* ]] || ! head -c 200 "${BODY}" | grep -qi -- "${start}"; then
    bad "${path}: answers, but not with the expected file (type: ${TYPE:-none})"
    note 'A challenge page or another website is answering for this address.'
    return
  fi
  if [[ "${HOST}" != localhost* ]] && grep -Eq 'https?://(localhost|127\.0\.0\.1|example\.com)' "${BODY}"; then
    bad "${path}: contains a wrong site address"
    note 'Set NEXT_PUBLIC_SERVER_URL in .env, then run: sudo bash update.sh --force'
    return
  fi
  if [[ "${path}" == /robots.txt ]] && ! grep -Fqi "Sitemap: ${BASE}/sitemap.xml" "${BODY}"; then
    bad "${path}: lists a different address than ${BASE}"
    note "It says: $(grep -i '^Sitemap:' "${BODY}" | head -n 1)"
    note 'Add the address it lists to Search Console, or fix NEXT_PUBLIC_SERVER_URL and redeploy.'
    return
  fi
  if (( ${SECONDS_TAKEN%.*} >= 10 )); then
    bad "${path}: takes ${SECONDS_TAKEN}s, slow enough for Google to give up"
    return
  fi
  ok "${path} (${SECONDS_TAKEN}s)"
}

printf '\nChecking %s the way Google does\n\n' "${BASE}"
check /robots.txt text/plain 'user-agent'
check /sitemap.xml xml '<?xml'
check /news-sitemap.xml xml '<?xml'

fetch "${BASE}/"
if [[ "${STATUS}" == "200" ]] && ! head -c 200000 "${BODY}" | grep -qiE '<meta name="robots" content="[^"]*noindex'; then
  ok "Homepage can be indexed (${SECONDS_TAKEN}s)"
else
  bad "Homepage: HTTP ${STATUS}, or marked noindex"
  explain
fi

# Google may use IPv6 whenever the domain has an AAAA record.
if command -v getent >/dev/null 2>&1 && getent ahostsv6 "${HOST}" 2>/dev/null | grep -qvi '::ffff:'; then
  fetch "${BASE}/robots.txt" -6
  if [[ "${STATUS}" == "200" ]]; then
    ok 'IPv6 address works'
  else
    bad 'The domain has an IPv6 (AAAA) record that does not answer from here'
    note 'If this server has no IPv6, delete the AAAA record in your DNS.'
  fi
fi

printf '\n'
if (( PROBLEMS == 0 )); then
  cat <<'DONE'
Everything Google needs is reachable. In Search Console remove the old sitemap
entries, submit sitemap.xml and news-sitemap.xml again, and use
Settings > robots.txt > Request a recrawl. "Couldn't fetch" can stay for a few
days after that, because Google shows its last attempt until it tries again.
DONE
  exit 0
fi
printf '%s problem(s) found. Fix them, then run this check again.\n' "${PROBLEMS}"
exit 1
