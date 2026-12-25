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

if [ -f Dockerfile ] && [ -z "$archive" ]; then file=docker-compose.yml
else file=docker-compose.prod.yml; fi
dc() { docker compose -f "$file" "$@"; }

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

# Останавливаем всё, включая старые контейнеры backend/frontend. Тома не удаляются.
dc down --remove-orphans

mkdir -p backups
backup="backups/data-$(date +%Y%m%d-%H%M%S).tar.gz"
if ! dc run --rm --no-deps -T app tar -C /data -czf - . > "$backup"; then
  echo "Бэкап не удался, обновление отменено" >&2
  rm -f "$backup"
  [ -z "$current" ] || { docker tag "$PREVIOUS" "$IMAGE"; dc up -d --no-build; }
  exit 1
fi
echo "Бэкап: $backup"
ls -1t backups/data-*.tar.gz | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f

healthy() {
  for _ in $(seq 1 30); do
    [ "$(docker inspect --format '{{.State.Health.Status}}' idea-forum 2>/dev/null)" = healthy ] && return 0
    sleep 2
  done
  return 1
}

if dc up -d --no-build && healthy; then
  echo "Обновление выполнено."
  exit 0
fi

echo "Новая версия не запустилась:" >&2
dc logs --tail 50 app >&2 || true
if [ -n "$current" ]; then
  docker tag "$PREVIOUS" "$IMAGE"
  dc up -d --no-build --force-recreate
  echo "Возвращён предыдущий образ." >&2
fi
exit 1
