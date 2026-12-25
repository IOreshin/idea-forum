from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase

import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./idea-forum.db")

engine = create_async_engine(
    DATABASE_URL, 
    connect_args={"check_same_thread": False}, 
    echo=os.getenv("SQL_ECHO") == "1"
)

AsyncSessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
