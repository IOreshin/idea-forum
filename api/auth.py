"""Пользователь и права берутся из userinfo внешней авторизации (oauth2-proxy)."""
import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass

import anyio
from fastapi import Depends, HTTPException, Request

USERINFO_URL = os.getenv("USERINFO_URL", "")
ADMIN_GROUPS = {g.strip().lstrip("/") for g in os.getenv("ADMIN_GROUPS", "").split(",") if g.strip()}
# Только для локальной разработки: пользователь-админ без авторизации
DEBUG_USER = os.getenv("AUTH_DEBUG_USER", "")

if not USERINFO_URL and not DEBUG_USER:
    raise RuntimeError("Не указан USERINFO_URL")


@dataclass
class User:
    username: str
    groups: list[str]
    is_admin: bool


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # редирект на страницу входа означает "не авторизован"


_opener = urllib.request.build_opener(_NoRedirect)


def _fetch_userinfo(headers: dict) -> dict:
    with _opener.open(urllib.request.Request(USERINFO_URL, headers=headers), timeout=5) as res:
        return json.load(res)


async def current_user(request: Request) -> User:
    # Защита от запросов с чужих сайтов с cookie пользователя
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "Cross-site запрос отклонён")

    if DEBUG_USER:
        return User(DEBUG_USER, [], True)

    headers = {h: request.headers[h] for h in ("cookie", "authorization") if h in request.headers}
    if not headers:
        raise HTTPException(401, "Не авторизован")

    try:
        info = await anyio.to_thread.run_sync(_fetch_userinfo, headers)
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 401, 403):
            raise HTTPException(401, "Не авторизован")
        raise HTTPException(503, "Сервис авторизации вернул ошибку")
    except (OSError, ValueError):
        raise HTTPException(503, "Сервис авторизации недоступен")

    username = info.get("preferredUsername") or info.get("user") or info.get("email")
    if not username:
        raise HTTPException(401, "В userinfo нет имени пользователя")
    groups = info.get("groups") or []
    is_admin = any(g.lstrip("/") in ADMIN_GROUPS for g in groups)
    return User(username, groups, is_admin)


async def admin_user(user: User = Depends(current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(403, "Нужны права администратора")
    return user
