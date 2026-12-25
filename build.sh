#!/usr/bin/env bash
# Полная сборка образа.
#   ./build.sh              обычная сборка
#   ./build.sh --clean      без кэша, со свежими базовыми образами
#   ./build.sh --export     дополнительно сохранить образ в idea-forum.tar.gz
set -euo pipefail
cd "$(dirname "$0")"

flags=()
export_image=0
for arg in "$@"; do
  case "$arg" in
    --clean)  flags+=(--no-cache --pull) ;;
    --export) export_image=1 ;;
    *) echo "Неизвестный параметр: $arg" >&2; exit 2 ;;
  esac
done

for f in Dockerfile caddy/Caddyfile keycloak/realm.json api/main.py api/server.py api/requirements.txt \
         frontend/package.json frontend/package-lock.json; do
  [ -f "$f" ] || { echo "Нет файла $f" >&2; exit 1; }
done

docker compose -f docker-compose.yml build ${flags[@]+"${flags[@]}"}

if [ "$export_image" = 1 ]; then
  docker compose -f docker-compose.yml pull --ignore-buildable --policy missing
  docker save $(docker compose -f docker-compose.yml config --images) | gzip > idea-forum.tar.gz
  echo "Образ сохранён: idea-forum.tar.gz"
fi
echo "Сборка готова."
