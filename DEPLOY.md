# Развёртывание idea-forum

Всё работает в одном docker compose: Caddy (HTTPS), oauth2-proxy, приложение, Keycloak и PostgreSQL.
Наружу открыты только порты 80 и 443. Нужно около 2 ГБ памяти.

## Первый запуск

1. Склонировать репозиторий и перейти в директорию:
```bash
git clone https://github.com/IOreshin/idea-forum
cd idea-forum
```

2. Создать `.env` с паролями, указав домен без `https://`:
```bash
bash setup.sh forum.example.com
```

3. Положить сертификат (с цепочкой) в `certs/fullchain.pem`, ключ в `certs/privkey.pem`.

4. Запустить:
```bash
sudo bash update.sh --no-pull
```

Приложение: `https://ДОМЕН/idea-forum/`. Логин `forumadmin`, пароль `APP_ADMIN_PASSWORD`
из `.env` (при первом входе его попросят сменить).

## Пользователи

Консоль Keycloak: `https://ДОМЕН/auth/admin/`, пользователь `admin`, пароль `KC_ADMIN_PASSWORD`.
Слева выбрать realm **idea-forum**, затем Users → Add user. Обязательно заполнить
email, имя и фамилию, затем задать пароль на вкладке Credentials.
Админ форума: пользователь в группе `idea-forum-admins` (после добавления нужен повторный вход).

`keycloak/realm.json` и пароли из `.env` применяются только при первом запуске.
Дальше всё меняется в консоли Keycloak.

## Обновление

```bash
cd idea-forum
git pull
sudo bash update.sh --no-pull
```

После замены сертификата: `sudo docker compose restart caddy`.

## Сервер без интернета

На машине сборки выполнить `sudo bash build.sh --export`, перенести на сервер
`idea-forum.tar.gz`, `update.sh`, `docker-compose.yml`, `caddy/`, `keycloak/`, `.env`, `certs/`, затем:
```bash
sudo bash update.sh idea-forum.tar.gz
```

## Восстановление из бэкапа

Приложение (идеи и картинки):
```bash
sudo docker compose down
sudo docker compose run --rm --no-deps -T app sh -c 'rm -rf /data/* && tar -C /data -xzf -' < backups/data-ДАТА.tar.gz
```

Keycloak (пользователи):
```bash
sudo docker compose up -d --wait keycloak-db
sudo docker compose exec -T keycloak-db sh -c 'dropdb -U keycloak --if-exists --force keycloak && createdb -U keycloak keycloak'
gunzip -c backups/keycloak-ДАТА.sql.gz | sudo docker compose exec -T keycloak-db psql -q -U keycloak keycloak
sudo docker compose up -d
```
