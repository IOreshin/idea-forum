from fastapi import FastAPI, Depends, HTTPException, status, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, event, delete, func, update
from sqlalchemy.orm import joinedload
from contextlib import asynccontextmanager
import uvicorn

from dotenv import load_dotenv
load_dotenv()  # до импорта модулей, читающих переменные окружения

from database import get_db, engine, Base
import models
import schemas
from auth import User, current_user, admin_user

import anyio
import secrets
from pathlib import Path
import os

# Расширение -> допустимые сигнатуры в начале файла
ALLOWED_ATTACHMENTS = {
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".gif": (b"GIF87a", b"GIF89a"),
    ".webp": (b"RIFF",),
}
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB") or 10) * 1024 * 1024
ISSUES_STATIC_PATH = os.getenv("ISSUES_STATIC_PATH")

if not ISSUES_STATIC_PATH:
    raise Exception("Не указан ISSUES_STATIC_PATH")

Path(ISSUES_STATIC_PATH).mkdir(exist_ok=True, parents=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield  # В этой точке приложение работает и принимает запросы

app = FastAPI(title="idea-forum API", lifespan = lifespan)
origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://localhost:7000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=ISSUES_STATIC_PATH), name="uploads")

async def ensure_issue(issue_id: int, db: AsyncSession):
    query = select(models.Issue).where(models.Issue.id == issue_id)
    result = await db.execute(query)
    issue = result.scalar_one_or_none()

    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found"
        )

    return issue

# Включаем поддержку Foreign Key для асинхронного SQLite
@event.listens_for(engine.sync_engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

def remove_files(filenames):
    """Удаляет файлы вложений; вызывать после commit."""
    for filename in filenames:
        try:
            Path(ISSUES_STATIC_PATH, filename).unlink(missing_ok=True)
        except OSError as e:
            print(e)

# Без авторизации: для healthcheck контейнера
@app.get("/api/health")
async def health():
    return {"status": "ok"}

@app.get("/api/me")
async def me(user: User = Depends(current_user)):
    return {"username": user.username, "isAdmin": user.is_admin, "groups": user.groups}

@app.post("/api/issues", status_code=status.HTTP_201_CREATED)
async def create_issue(issue_data: schemas.IssueCreate, db: AsyncSession = Depends(get_db),
                       user: User = Depends(current_user)):
    # Автора берём из авторизации, а не из тела запроса
    new_issue = models.Issue(**{**issue_data.model_dump(), "created_by": user.username})

    db.add(new_issue)
    await db.commit()

    return True

@app.get("/api/issues", response_model=list[schemas.IssueResponse], status_code=status.HTTP_200_OK)
async def get_issues(db: AsyncSession = Depends(get_db), user: User = Depends(current_user)):
    query = (
        select(
            models.Issue.id,
            models.Issue.label,
            models.Issue.description,
            models.Issue.status,
            models.Issue.created_by,
            models.Issue.created_at,
            models.Issue.updated_at,
            # Подсчитываем уникальные ID голосов и комментариев
            func.count(func.distinct(models.IssueVote.id)).label("votes_count"),
            func.count(func.distinct(models.IssueComment.id)).label("comments_count")
        )
        .outerjoin(models.IssueVote, models.Issue.id == models.IssueVote.issue_id)
        .outerjoin(models.IssueComment, models.Issue.id == models.IssueComment.issue_id)
        .group_by(models.Issue.id)
    )

    result = await db.execute(query)

    return result.mappings().all()

@app.get("/api/issues/{issue_id}", response_model=schemas.IssueDetails, status_code=status.HTTP_200_OK)
async def get_issue_details(issue_id: int, db: AsyncSession = Depends(get_db),
                            user: User = Depends(current_user)):
    await ensure_issue(issue_id, db)

    query = (
        select(models.Issue)
        .options(
            joinedload(models.Issue.comments),
            joinedload(models.Issue.attachments)
        )
        .where(models.Issue.id == issue_id)
    )

    result = await db.execute(query)
    issue = result.unique().scalar_one()

    votes_count_query = select(func.count(models.IssueVote.id)).where(models.IssueVote.issue_id == issue_id)
    votes_count = (await db.execute(votes_count_query)).scalar_one()

    user_vote_query = select(models.IssueVote.id).where(
        models.IssueVote.issue_id == issue_id,
        models.IssueVote.username == user.username
    )
    voted_by_user = (await db.execute(user_vote_query)).scalar() is not None

    return schemas.IssueDetails(
        id=issue.id,
        label=issue.label,
        description=issue.description,
        status=issue.status,
        created_by=issue.created_by,
        created_at=issue.created_at,
        updated_at=issue.updated_at,
        comments=issue.comments,
        attachments=issue.attachments,
        votes_count=votes_count,
        voted_by_user=voted_by_user
    )

@app.post("/api/issues/votes", status_code=status.HTTP_201_CREATED)
async def add_vote(vote_data: schemas.IssueVote, db: AsyncSession = Depends(get_db),
                   user: User = Depends(current_user)):
    await ensure_issue(vote_data.issue_id, db)

    existing = select(models.IssueVote.id).where(
        models.IssueVote.issue_id == vote_data.issue_id,
        models.IssueVote.username == user.username
    )
    # Один пользователь - один голос
    if (await db.execute(existing)).first() is None:
        db.add(models.IssueVote(issue_id=vote_data.issue_id, username=user.username))
        await db.commit()

    return None

@app.delete("/api/issues/votes", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vote(vote_data: schemas.IssueVote, db: AsyncSession = Depends(get_db),
                      user: User = Depends(current_user)):
    delete_query = (
        delete(models.IssueVote).
        where(
            models.IssueVote.issue_id == vote_data.issue_id,
            models.IssueVote.username == user.username
        ))
    await db.execute(delete_query)
    await db.commit()

    return None

@app.delete("/api/issues/{issue_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_issue(issue_id: int, db: AsyncSession = Depends(get_db),
                       user: User = Depends(admin_user)):
    await ensure_issue(issue_id, db)

    files_query = select(models.IssueAttachment.filename).where(models.IssueAttachment.issue_id == issue_id)
    filenames = (await db.execute(files_query)).scalars().all()

    await db.execute(delete(models.Issue).where(models.Issue.id == issue_id))
    await db.commit()
    remove_files(filenames)

    return None

@app.post("/api/issues/comments", status_code=status.HTTP_201_CREATED)
async def add_comment(comment_data: schemas.CommentCreate, db: AsyncSession = Depends(get_db),
                      user: User = Depends(current_user)):
    await ensure_issue(comment_data.issue_id, db)
    # Интерфейс присылает parent_id = null или id родителя
    data = {**comment_data.model_dump(), "username": user.username}
    data["parent_id"] = data["parent_id"] or None

    db.add(models.IssueComment(**data))
    await db.commit()

    return True

@app.delete("/api/issues/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(comment_id: int, db: AsyncSession = Depends(get_db),
                         user: User = Depends(current_user)):
    query = select(models.IssueComment.username, models.IssueComment.issue_id).where(models.IssueComment.id == comment_id)
    row = (await db.execute(query)).first()

    if row is None:
        raise HTTPException(404, detail="Comment not found")
    author, issue_id = row
    if not user.is_admin and author != user.username:
        raise HTTPException(403, detail="Можно удалить только свой комментарий")

    # Вместе с комментарием удаляем всю ветку ответов
    links_query = select(models.IssueComment.id, models.IssueComment.parent_id).where(
        models.IssueComment.issue_id == issue_id)
    links = (await db.execute(links_query)).all()
    branch = {comment_id}
    while True:
        found = {cid for cid, parent in links if parent in branch} - branch
        if not found:
            break
        branch |= found

    await db.execute(delete(models.IssueComment).where(models.IssueComment.id.in_(branch)))
    await db.commit()

    return None

@app.get("/api/issues/{issue_id}/attachments", response_model=list[schemas.AttachmentResponse], status_code=status.HTTP_200_OK)
async def get_attachments(issue_id: int, db: AsyncSession = Depends(get_db),
                          user: User = Depends(current_user)):
    query = (
        select(
            models.IssueAttachment.id,
            models.IssueAttachment.filename,
        ).where(
            models.IssueAttachment.issue_id == issue_id
        )
    )

    result = await db.execute(query)

    return result.mappings().all()

@app.post("/api/issues/{issue_id}/attachments")
async def add_attachment(issue_id: int, db: AsyncSession = Depends(get_db), file: UploadFile = File(...),
                         user: User = Depends(current_user)):
    issue = await ensure_issue(issue_id, db)
    if not user.is_admin and issue.created_by != user.username:
        raise HTTPException(403, detail="Загружать файлы может автор или администратор")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_ATTACHMENTS:
        raise HTTPException(400, "Можно загружать только PNG, JPEG, GIF и WebP")

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Файл слишком большой")
    if not content.startswith(ALLOWED_ATTACHMENTS[ext]) or (ext == ".webp" and content[8:12] != b"WEBP"):
        raise HTTPException(400, "Содержимое файла не соответствует расширению")

    safe_filename = f"{secrets.token_hex(8)}{ext}"
    base_dir = Path(ISSUES_STATIC_PATH).resolve()

    try:
        base_dir.mkdir(parents=True, exist_ok=True)
        await anyio.Path(base_dir / safe_filename).write_bytes(content)
    except Exception:
        raise HTTPException(status_code=500, detail="Ошибка при сохранении файла")

    db.add(models.IssueAttachment(filename=safe_filename, issue_id=issue_id))
    await db.commit()

    return None

@app.delete("/api/issues/{issue_id}/attachments/{attach_id}")
async def delete_attachment(issue_id: int, attach_id: int, db: AsyncSession = Depends(get_db),
                            user: User = Depends(admin_user)):
    delete_query = (
        delete(models.IssueAttachment)
        .where(models.IssueAttachment.id == attach_id, models.IssueAttachment.issue_id == issue_id)
        .returning(models.IssueAttachment.filename)
    )

    filename = (await db.execute(delete_query)).scalar_one_or_none()

    if filename is None:
        raise HTTPException(status_code=404, detail="Attachment not found")

    await db.commit()
    remove_files([filename])

    return None

@app.patch("/api/issues/{issue_id}/status", status_code=status.HTTP_200_OK)
async def update_status(issue_id: int, status_data: schemas.UpdateStatus, db: AsyncSession = Depends(get_db),
                        user: User = Depends(admin_user)):
    update_query = (
        update(models.Issue)
        .where(models.Issue.id == issue_id)
        .values(status = status_data.status)
    )

    result = await db.execute(update_query)

    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Issue not found")

    await db.commit()

    return {"message": "Status updated"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
