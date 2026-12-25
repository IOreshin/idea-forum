# Развёртывание idea-forum (один контейнер)

## Первый запуск

1. Склонировать репозиторий и перейти в директорию:
```bash
git clone https://github.com/IOreshin/idea-forum
cd idea-forum
```

2. Создать файл настроек и указать в нём `USERINFO_URL` и `ADMIN_GROUPS`:
```bash
cp .env.example .env
```

3. Собрать и запустить:
```bash
sudo bash build.sh
sudo docker compose up -d
```

Проверка: `curl http://localhost:5454/api/health` должен вернуть `{"status":"ok"}`.
Само приложение работает только через прокси с авторизацией. По http:://localhost:5454 должна открыться страничка, но доступа для создания/изменения записей не будет.

## Обновление

```bash
cd idea-forum
git pull
sudo bash update.sh --no-pull
```

## Сервер без исходников

На машине сборки выполнить `sudo bash build.sh --export`, перенести на сервер
`idea-forum.tar.gz`, `update.sh`, `docker-compose.prod.yml` и `.env`, затем:
```bash
sudo bash update.sh idea-forum.tar.gz
```

## Внешняя авторизация

Прокси (oauth2-proxy и т.п.) должен:
- направлять `/idea-forum/` на порт 5454 (префикс можно срезать или оставить);
- передавать приложению cookie пользователя (или заголовок `Authorization`).

Сервер сам запрашивает `USERINFO_URL` с этими заголовками. Админ: пользователь,
у которого в `groups` есть одна из `ADMIN_GROUPS`. Свои группы видно по адресу `/idea-forum/api/me`.

## Восстановление данных из бэкапа

```bash
sudo docker compose down
sudo docker compose run --rm --no-deps -T app sh -c 'rm -rf /data/* && tar -C /data -xzf -' < backups/ИМЯ.tar.gz
sudo docker compose up -d
```