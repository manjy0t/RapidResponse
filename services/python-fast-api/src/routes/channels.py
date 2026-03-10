from fastapi import APIRouter, HTTPException, Depends
from pydantic import ValidationError
from models.entities import Channel, ChannelData, Message, Membership, MembershipData, SourceChannel
from utils.access_control import get_user_id, require_channel_membership, require_channel_admin, require_channel_exists

router = APIRouter(prefix="/api/channels")


@router.get("/")
async def list_channels(user_id: str = Depends(get_user_id)):
    """List only channels the requesting user is a member of."""
    membership_ks = Membership.get_keyspace()
    rows = membership_ks.query(
        f"SELECT memberships.channel_id FROM ${{keyspace}} WHERE memberships.user_id = $user_id",
        user_id=user_id,
    )
    channel_ids = [row["channel_id"] for row in rows]
    if not channel_ids:
        return []

    channel_ks = Channel.get_keyspace()
    keys_str = ", ".join([f'"{cid}"' for cid in channel_ids])
    channel_rows = channel_ks.query(
        f"SELECT META().id, channels.* FROM {channel_ks} USE KEYS [{keys_str}]"
    )
    channels = []
    for row in channel_rows:
        data_dict = {k: v for k, v in row.items() if k != "id"}
        if not data_dict:
            continue
        try:
            channels.append({"id": row["id"], **ChannelData(**data_dict).model_dump()})
        except (ValidationError, KeyError):
            continue
    return channels


@router.post("/")
async def create_channel(body: ChannelData, user_id: str = Depends(get_user_id)):
    """Create a channel and auto-add the creator as an admin member."""
    # Check for duplicate channel name
    channel_ks = Channel.get_keyspace()
    existing = channel_ks.query(
        f"SELECT META().id FROM ${{keyspace}} WHERE channels.name = $name LIMIT 1",
        name=body.name,
    )
    if existing:
        raise HTTPException(status_code=409, detail="A channel with this name already exists")

    body.created_by = user_id
    channel = Channel.create(body)

    # Auto-add the creator as an admin member
    Membership.create(MembershipData(
        channel_id=channel.id,
        user_id=user_id,
        role="admin",
    ))

    return {"id": channel.id, **channel.data.model_dump()}


@router.delete("/{channel_id}")
async def delete_channel(channel_id: str, user_id: str = Depends(get_user_id)):
    """Delete a channel. Only channel admins can do this."""
    require_channel_admin(channel_id, user_id)

    # Delete all memberships for this channel
    membership_ks = Membership.get_keyspace()
    membership_ks.query(
        f"DELETE FROM ${{keyspace}} WHERE memberships.channel_id = $channel_id",
        channel_id=channel_id,
    )

    # Delete all messages for this channel
    message_ks = Message.get_keyspace()
    message_ks.query(
        f"DELETE FROM ${{keyspace}} WHERE messages.channel_id = $channel_id",
        channel_id=channel_id,
    )

    deleted = Channel.delete(channel_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Channel not found")
    return {"ok": True}


@router.get("/{channel_id}/messages")
async def get_channel_messages(
    channel_id: str,
    include_threads: bool = False,
    include_deleted: bool = False,
    user_id: str = Depends(get_user_id),
):
    """Get messages in a channel. Only accessible to channel members."""
    require_channel_exists(channel_id)
    require_channel_membership(channel_id, user_id)

    conditions = ["messages.channel_id = $channel_id"]

    if not include_threads:
        conditions.append("(messages.parent_id IS NULL OR messages.parent_id IS MISSING)")

    if not include_deleted:
        conditions.append("(messages.deleted_at IS NULL OR messages.deleted_at IS MISSING)")

    where_clause = " AND ".join(conditions)
    keyspace = Message.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, messages.* FROM ${{keyspace}} WHERE {where_clause} ORDER BY messages.created_at ASC",
        channel_id=channel_id,
    )
    return [{"id": row["id"], **{k: v for k, v in row.items() if k != "id"}} for row in rows]


@router.get("/{channel_id}/sources")
async def get_channel_sources(channel_id: str, user_id: str = Depends(get_user_id)):
    """Get sources for a channel. Only accessible to channel members."""
    require_channel_exists(channel_id)
    require_channel_membership(channel_id, user_id)

    keyspace = SourceChannel.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, source_channels.* FROM ${{keyspace}} WHERE source_channels.channel_id = $channel_id",
        channel_id=channel_id,
    )
    return [{"id": row["id"], **{k: v for k, v in row.items() if k != "id"}} for row in rows]


@router.get("/{channel_id}/members")
async def get_channel_members(channel_id: str, user_id: str = Depends(get_user_id)):
    """Get members of a channel. Only accessible to channel members."""
    require_channel_exists(channel_id)
    require_channel_membership(channel_id, user_id)

    keyspace = Membership.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, memberships.* FROM ${{keyspace}} WHERE memberships.channel_id = $channel_id",
        channel_id=channel_id,
    )
    return [{"id": row["id"], **{k: v for k, v in row.items() if k != "id"}} for row in rows]
