"""Точка входа для единого контейнера: API из main.py + собранный фронтенд."""
import os

from fastapi.staticfiles import StaticFiles

from main import app as api

# Монтируется последним, поэтому /api и /uploads имеют приоритет
api.mount("/", StaticFiles(directory=os.getenv("STATIC_DIR", "static"), html=True), name="frontend")

PREFIX = os.getenv("BASE_PATH", "/").rstrip("/")
# Запас 64 КБ на служебные части multipart
MAX_BODY = int(os.getenv("MAX_UPLOAD_MB") or 10) * 1024 * 1024 + 64 * 1024


async def reply(send, status, headers=(), body=b""):
    await send({"type": "http.response.start", "status": status, "headers": list(headers)})
    await send({"type": "http.response.body", "body": body})


async def app(scope, receive, send):
    """Срезает префикс (/idea-forum). Работает и если внешний прокси уже срезал его сам."""
    if PREFIX and scope["type"] == "http":
        path = scope["path"]
        if path == PREFIX:
            # Относительный redirect: не зависит от хоста и схемы за прокси
            location = PREFIX.rsplit("/", 1)[-1] + "/"
            if scope.get("query_string"):
                location += "?" + scope["query_string"].decode("latin-1")
            await reply(send, 308, [(b"location", location.encode("latin-1"))])
            return
        if path.startswith(PREFIX + "/"):
            path = path[len(PREFIX):]
            scope = {**scope, "path": path, "raw_path": path.encode()}
    # Отсекаем большие загрузки до того, как тело будет принято на диск
    if scope["type"] == "http" and scope["method"] == "POST" and scope["path"].endswith("/attachments"):
        length = dict(scope["headers"]).get(b"content-length", b"")
        if not length.isdigit() or int(length) > MAX_BODY:
            await reply(send, 413, [(b"content-type", b"application/json")],
                        '{"detail": "Файл слишком большой"}'.encode())
            return
    await api(scope, receive, send)
