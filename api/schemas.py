from pydantic import BaseModel, Field
from datetime import datetime
from typing import Literal, Optional

class IssueCreate(BaseModel):
    label: str = Field(..., min_length=1, max_length=100, examples=["Создать страницу", "Убрать графику"])
    description: str = Field(..., min_length=1, max_length=1000)
    created_by: str = Field(..., min_length=1, max_length=100)

class CommentCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000, examples=["Спасибо за задачу! Все реализовано!"])
    issue_id: int
    parent_id: Optional[int] = None
    username: str = Field(..., min_length=1, max_length=255, examples=["Иван Иванов"])

class IssueVote(BaseModel):
    issue_id: int
    username: str

class IssueResponse(BaseModel):
    id: int
    label: str
    description: str
    status: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    votes_count: int
    comments_count: int

    class Config:
        from_attributes = True

class CommentResponse(BaseModel):
    id: int
    text: str
    parent_id: Optional[int] = None
    username: str
    created_at: datetime

    class Config:
        from_attributes = True

class AttachmentResponse(BaseModel):
    id: int
    filename: str

    class Config:
        from_attributes = True

class IssueDetails(BaseModel):
    id: int
    label: str
    description: str
    status: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    comments: list[CommentResponse]
    attachments: list[AttachmentResponse]
    votes_count: int
    voted_by_user: bool

    class Config:
        from_attributes = True

class UpdateStatus(BaseModel):
    status: Literal["open", "in_progress", "rejected", "closed"]
