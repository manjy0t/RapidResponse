from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Depends
from models.entities import Message, MessageData
from models.types import AddReactionRequest, RemoveReactionRequest, EditMessageRequest
from utils.access_control import get_user_id, require_channel_membership, require_channel_exists

router = APIRouter(prefix="/api/messages")


@router.post("/")
async def create_message(body: MessageData, user_id: str = Depends(get_user_id)):
    """Send a message to a channel. Only channel members can send messages."""
    require_channel_exists(body.channel_id)
    require_channel_membership(body.channel_id, user_id)

    body.sender_id = user_id

    # Dedup: if client_id is provided, check for existing message
    if body.client_id:
        keyspace = Message.get_keyspace()
        rows = keyspace.query(
            f"SELECT META().id, messages.* FROM ${{keyspace}} WHERE messages.client_id = $client_id LIMIT 1",
            client_id=body.client_id,
        )
        if rows:
            row = rows[0]
            return {"id": row["id"], **{k: v for k, v in row.items() if k != "id"}}

    message = Message.create(body)
    return {"id": message.id, **message.data.model_dump()}


@router.post("/{message_id}/reactions")
async def add_reaction(message_id: str, body: AddReactionRequest, user_id: str = Depends(get_user_id)):
    """Add a reaction to a message. Only channel members can react."""
    message = Message.get(message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    require_channel_membership(message.data.channel_id, user_id)

    reactions = message.data.reactions
    if body.reaction not in reactions:
        reactions[body.reaction] = []
    if user_id not in reactions[body.reaction]:
        reactions[body.reaction].append(user_id)

    message.data.reactions = reactions
    Message.update(message)
    return {"id": message.id, **message.data.model_dump()}


@router.delete("/{message_id}/reactions")
async def remove_reaction(message_id: str, body: RemoveReactionRequest, user_id: str = Depends(get_user_id)):
    """Remove a reaction from a message. Only the user who reacted can remove it."""
    message = Message.get(message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    require_channel_membership(message.data.channel_id, user_id)

    reactions = message.data.reactions
    if body.reaction in reactions and user_id in reactions[body.reaction]:
        reactions[body.reaction].remove(user_id)
        if not reactions[body.reaction]:
            del reactions[body.reaction]

    message.data.reactions = reactions
    Message.update(message)
    return {"id": message.id, **message.data.model_dump()}


@router.get("/{message_id}/thread")
async def get_thread(message_id: str, user_id: str = Depends(get_user_id)):
    """Get thread replies for a message. Only channel members can view."""
    message = Message.get(message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    require_channel_membership(message.data.channel_id, user_id)

    keyspace = Message.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, messages.* FROM ${{keyspace}} WHERE messages.parent_id = $parent_id ORDER BY messages.created_at ASC",
        parent_id=message_id,
    )
    return [{"id": row["id"], **{k: v for k, v in row.items() if k != "id"}} for row in rows]


@router.put("/{message_id}")
async def edit_message(message_id: str, body: EditMessageRequest, user_id: str = Depends(get_user_id)):
    """Edit a message. Only the sender can edit their own message."""
    message = Message.get(message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    require_channel_membership(message.data.channel_id, user_id)

    if message.data.sender_id != user_id:
        raise HTTPException(status_code=403, detail="Only the sender can edit this message")

    message.data.content = body.content
    message.data.edited_at = datetime.now(timezone.utc).isoformat()
    Message.update(message)
    return {"id": message.id, **message.data.model_dump()}


@router.delete("/{message_id}")
async def delete_message(message_id: str, user_id: str = Depends(get_user_id)):
    """Soft-delete a message. Only the sender or a channel admin can delete."""
    message = Message.get(message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    require_channel_membership(message.data.channel_id, user_id)

    if message.data.sender_id != user_id:
        # Check if user is channel admin
        from utils.access_control import require_channel_admin
        require_channel_admin(message.data.channel_id, user_id)

    message.data.deleted_at = datetime.now(timezone.utc).isoformat()
    Message.update(message)
    return {"id": message.id, **message.data.model_dump()}
