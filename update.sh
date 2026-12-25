#!/usr/bin/env bash
# Обновление (и первый запуск) с бэкапом данных и откатом образа.
#   ./update.sh                        git pull + сборка + перезапуск
#   ./update.sh --no-pull              сборка из текущих файлов
#   ./update.sh idea-forum.tar.gz      установить готовый образ (сервер без исходников)
set -euo pipefail
cd "$(dirname "$0")"

IMAGE=idea-forum:latest
PREVIOUS=idea-forum:previous
KEEP_BACKUPS=10
archive="" pull=1
for arg in "$@"; do
  case "$arg" in
    --no-pull) pull=0 ;;
    -*) echo "Неизвестный параметр: $arg" >&2; exit 2 ;;
    *) archive="$arg" ;;
  esac
done

dc() { docker compose -f docker-compose.yml "$@"; }

for name in DOMAIN OIDC_CLIENT_SECRET COOKIE_SECRET KC_DB_PASSWORD KC_ADMIN_PASSWORD APP_ADMIN_PASSWORD; do
  grep -q "^$name=." .env 2>/dev/null || { echo "В .env нет $name. Запустите bash setup.sh <домен>" >&2; exit 1; }
done
for f in certs/fullchain.pem certs/privkey.pem; do
  [ -f "$f" ] || { echo "Нет файла $f" >&2; exit 1; }
done

# Защита от запуска с пустой базой из-за смены имени проекта compose
project=$(dc config | sed -n 's/^name: //p')
if ! docker volume inspect "${project}_idea-data" >/dev/null 2>&1; then
  others=$(docker volume ls -q | grep '_idea-data$' || true)
  if [ -n "$others" ]; then
    echo "Тома ${project}_idea-data нет, но есть другие:" >&2
    echo "$others" >&2
    echo "Укажите в .env COMPOSE_PROJECT_NAME=<имя тома без _idea-data>" >&2
    exit 1
  fi
fi

# Запоминаем работающий образ для отката
current=$(docker inspect --format '{{.Image}}' idea-forum 2>/dev/null || true)
[ -z "$current" ] || docker tag "$current" "$PREVIOUS"

# Новый образ готовим, пока старая версия ещё работает
if [ -n "$archive" ]; then
  docker load -i "$archive"
elif [ -f Dockerfile ]; then
  if [ "$pull" = 1 ] && [ -d .git ]; then
    git pull --ff-only
    # после pull перезапускаемся, чтобы выполнить уже новую версию скрипта
    exec bash ./update.sh --no-pull
  fi
  bash ./build.sh
else
  echo "Нет исходников: передайте архив образа" >&2
  exit 1
fi

# Сторонние образы скачиваем до остановки (в архиве они уже есть)
dc pull --ignore-buildable --policy missing

# Останавливаем всё. Тома не удаляются.
dc down --remove-orphans

mkdir -p backups
chmod 700 backups
stamp=$(date +%Y%m%d-%H%M%S)
backup="backups/data-$stamp.tar.gz"
kc_backup="backups/keycloak-$stamp.sql.gz"

make_backup() {
  dc run --rm --no-deps -T app tar -C /data -czf - . > "$backup" &&
  dc up -d --wait keycloak-db &&
  dc exec -T keycloak-db pg_dump -U keycloak keycloak | gzip > "$kc_backup"
}

if ! make_backup; then
  echo "Бэкап не удался, обновление отменено" >&2
  rm -f "$backup" "$kc_backup"
  [ -z "$current" ] || docker tag "$PREVIOUS" "$IMAGE"
  dc up -d --no-build
  exit 1
fi
echo "Бэкап: $backup, $kc_backup"
for pattern in 'data-*.tar.gz' 'keycloak-*.sql.gz'; do
  ls -1t backups/$pattern | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f
done

if dc up -d --no-build --wait --wait-timeout 300; then
  dc restart caddy   # перечитать Caddyfile и сертификат
  echo "Обновление выполнено."
  exit 0
fi

echo "Не все сервисы запустились:" >&2
dc ps >&2 || true
dc logs --tail 50 >&2 || true
health=$(docker inspect --format '{{.State.Health.Status}}' idea-forum 2>/dev/null || true)
if [ -n "$current" ] && [ "$health" != healthy ]; then
  docker tag "$PREVIOUS" "$IMAGE"
  dc up -d --no-build --force-recreate app
  echo "Возвращён предыдущий образ приложения." >&2
fi
exit 1
