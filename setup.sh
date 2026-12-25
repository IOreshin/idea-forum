#!/usr/bin/env bash
# Создаёт или дополняет .env: домен и случайные пароли. Готовые значения не меняет.
#   bash setup.sh forum.example.com
set -euo pipefail
cd "$(dirname "$0")"
umask 077

touch .env
[ -z "$(tail -c1 .env)" ] || echo >> .env
add() { grep -q "^$1=" .env || echo "$1=$2" >> .env; }

if ! grep -q '^DOMAIN=' .env; then
  [ -n "${1:-}" ] || { echo "Укажите домен: bash setup.sh forum.example.com" >&2; exit 2; }
  add DOMAIN "$1"
fi
for name in OIDC_CLIENT_SECRET COOKIE_SECRET KC_DB_PASSWORD KC_ADMIN_PASSWORD APP_ADMIN_PASSWORD; do
  add "$name" "$(openssl rand -hex 16)"
done
add APP_ADMIN_USER forumadmin

mkdir -p certs
echo "Готово: .env"
[ -f certs/fullchain.pem ] && [ -f certs/privkey.pem ] ||
  echo "Положите сертификат в certs/fullchain.pem и ключ в certs/privkey.pem"
