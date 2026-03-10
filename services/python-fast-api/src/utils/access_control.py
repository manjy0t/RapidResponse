from fastapi import Header, HTTPException
from models.entities import Membership, Channel, User


def get_user_id(x_user_id: str = Header(..., description="ID of the requesting user")) -> str:
    """Extract and validate user_id from the X-User-Id request header."""
    if not x_user_id:
        raise HTTPException(status_code=401, detail="Missing X-User-Id header")
    user = User.get(x_user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return x_user_id


def require_channel_exists(channel_id: str) -> Channel:
    """Raise 404 if the channel does not exist. Returns the channel."""
    channel = Channel.get(channel_id)
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")
    return channel


def require_user_exists(user_id: str) -> User:
    """Raise 404 if the user does not exist. Returns the user."""
    user = User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def get_user_membership(channel_id: str, user_id: str) -> dict | None:
    """Check if a user is a member of a channel. Returns the membership row or None."""
    keyspace = Membership.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, memberships.* FROM ${{keyspace}} "
        f"WHERE memberships.channel_id = $channel_id AND memberships.user_id = $user_id "
        f"LIMIT 1",
        channel_id=channel_id,
        user_id=user_id,
    )
    return rows[0] if rows else None


def require_channel_membership(channel_id: str, user_id: str) -> dict:
    """Raise 403 if the user is not a member of the channel. Returns the membership."""
    membership = get_user_membership(channel_id, user_id)
    if not membership:
        raise HTTPException(status_code=403, detail="You are not a member of this channel")
    return membership


def require_channel_admin(channel_id: str, user_id: str) -> dict:
    """Raise 403 if the user is not an admin of the channel. Returns the membership."""
    membership = require_channel_membership(channel_id, user_id)
    if membership.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only channel admins can perform this action")
    return membership
