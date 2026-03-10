from typing import Optional

from pydantic import BaseModel


# Requests

class CreateSourceRequest(BaseModel):
    title: str
    content: str
    created_by: str


class UpdateSourceRequest(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None


class ShareSourceRequest(BaseModel):
    source_id: str
    channel_id: str


# Responses

class SourceResponse(BaseModel):
    id: str
    title: str
    content: str
    locked_by: Optional[str] = None
    created_by: str
    created_at: str
    updated_at: str
