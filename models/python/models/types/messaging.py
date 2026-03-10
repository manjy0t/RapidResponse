from typing import Optional

from pydantic import BaseModel


# Requests

class CreateChannelRequest(BaseModel):
    name: str
    description: str = ""
    created_by: str
    workspace_id: str = ""
    is_dm: bool = False
    is_private: bool = False
    topic: str = ""


class SendMessageRequest(BaseModel):
    content: str
    channel_id: str
    sender_id: str
    workspace_id: str = ""
    parent_id: Optional[str] = None
    client_id: Optional[str] = None


class JoinChannelRequest(BaseModel):
    channel_id: str
    user_id: str
    role: str = "member"


class AddReactionRequest(BaseModel):
    user_id: str = ""
    reaction: str


class RemoveReactionRequest(BaseModel):
    user_id: str
    reaction: str


class EditMessageRequest(BaseModel):
    content: str
    sender_id: str


# Responses

class ChannelResponse(BaseModel):
    id: str
    name: str
    description: str
    created_by: str
    created_at: str
    workspace_id: str = ""
    is_dm: bool = False
    is_private: bool = False
    topic: str = ""


class MessageResponse(BaseModel):
    id: str
    content: str
    channel_id: str
    sender_id: str
    created_at: str
    workspace_id: str = ""
    parent_id: Optional[str] = None
    reactions: dict[str, list[str]] = {}
    deleted_at: Optional[str] = None
    edited_at: Optional[str] = None
    status: str = "sent"
    client_id: Optional[str] = None


class MembershipResponse(BaseModel):
    id: str
    channel_id: str
    user_id: str
    role: str
    joined_at: str
