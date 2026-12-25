# Развёртывание idea-forum (один контейнер)

## Команды
    cp .env.example .env        # указать USERINFO_URL и ADMIN_GROUPS
    bash update.sh              # первый запуск и каждое обновление
    bash build.sh --clean       # только полная пересборка

Сервер без исходников: `bash build.sh --export`, перенести `idea-forum.tar.gz`,
`update.sh`, `docker-compose.prod.yml`, `.env`, затем `bash update.sh idea-forum.tar.gz`.

## Внешняя авторизация
Приложение слушает порт 5454. Прокси (oauth2-proxy и т.п.) должен:
- направлять `/idea-forum/` на порт 5454 (префикс можно срезать или оставить);
- передавать приложению cookie пользователя (или заголовок Authorization).

Сервер сам запрашивает `USERINFO_URL` с этими заголовками. Админ: пользователь,
у которого в `groups` есть одна из `ADMIN_GROUPS`. Свои группы видно по адресу `/idea-forum/api/me`.

Локальная разработка без авторизации: `AUTH_DEBUG_USER=имя` в окружении backend.
Не задавайте эту переменную на сервере.

## Восстановление данных из бэкапа
    docker compose down
    docker compose run --rm --no-deps -T app sh -c 'rm -rf /data/* && tar -C /data -xzf -' < backups/ИМЯ.tar.gz
    docker compose up -d
