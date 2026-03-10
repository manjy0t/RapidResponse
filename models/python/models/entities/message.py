from datetime import datetime, timezone
from typing import ClassVar, Optional

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class Attachment(BaseModel):
    type: str = ""
    url: str = ""
    name: str = ""
    size: int = 0
    mime_type: str = ""


class MessageData(BaseModel):
    content: str
    channel_id: str
    sender_id: str = ""
    created_at: str = ""
    workspace_id: str = ""
    parent_id: Optional[str] = None
    reactions: dict[str, list[str]] = {}
    deleted_at: Optional[str] = None
    edited_at: Optional[str] = None
    status: str = "sent"
    client_id: Optional[str] = None
    attachments: list[Attachment] = []

    def __init__(self, **data):
        super().__init__(**data)
        if not self.created_at:
            self.created_at = datetime.now(timezone.utc).isoformat()


class Message(BaseModelCouchbase[MessageData]):
    _collection_name: ClassVar[str] = "messages"
