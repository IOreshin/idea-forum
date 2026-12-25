from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, DateTime, func, ForeignKey
from typing import Optional
from database import Base
from datetime import datetime

class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), index=True)
    price: Mapped[float]
    is_available: Mapped[bool] = mapped_column(default=True)

class Issue(Base):
    __tablename__ = "issues"

    id: Mapped[int] = mapped_column(primary_key=True)
    label: Mapped[str] = mapped_column(String)
    description: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_by: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    status: Mapped[str] = mapped_column(String, default="open")
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    votes: Mapped[list["IssueVote"]] = relationship(back_populates="issue", cascade="all, delete-orphan")
    comments: Mapped[list["IssueComment"]] = relationship(back_populates="issue", cascade="all, delete-orphan")
    attachments: Mapped[list["IssueAttachment"]] = relationship(back_populates="issue", cascade="all, delete-orphan")


class IssueVote(Base):
    __tablename__ = "issues_votes"

    id: Mapped[int] = mapped_column(primary_key=True)
    issue_id: Mapped[int] = mapped_column(ForeignKey("issues.id", ondelete="CASCADE"))
    username: Mapped[str] = mapped_column(String)

    issue: Mapped["Issue"] = relationship(back_populates="votes")


class IssueComment(Base):
    __tablename__ = "issues_comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    issue_id: Mapped[int] = mapped_column(ForeignKey("issues.id", ondelete="CASCADE"))
    text: Mapped[str] = mapped_column(String)
    
    # Ссылка на id родительского комментария (может быть None, если это топ-уровень)
    parent_id: Mapped[Optional[int]] = mapped_column(ForeignKey("issues_comments.id", ondelete="SET NULL"))
    
    username: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # Связи
    issue: Mapped["Issue"] = relationship(back_populates="comments")
    
    # Связи для древовидной структуры (Self-referential)
    parent: Mapped[Optional["IssueComment"]] = relationship(remote_side=[id], back_populates="replies")
    replies: Mapped[list["IssueComment"]] = relationship(back_populates="parent", cascade="all, delete-orphan")

class IssueAttachment(Base):
    __tablename__ = "issues_attachments"

    id: Mapped[int] = mapped_column(primary_key=True)
    issue_id: Mapped[int] = mapped_column(ForeignKey("issues.id", ondelete="CASCADE"))
    filename: Mapped[str] = mapped_column(String)

    # Связь с задачей
    issue: Mapped["Issue"] = relationship(back_populates="attachments")