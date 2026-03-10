from fastapi import APIRouter, HTTPException, Depends
from models.entities import Membership, MembershipData
from utils.access_control import get_user_id, require_channel_admin, get_user_membership, require_channel_exists, require_user_exists

router = APIRouter(prefix="/api/memberships")


@router.post("/")
async def create_membership(body: MembershipData, user_id: str = Depends(get_user_id)):
    """Add a user to a channel. Only channel admins can add members."""
    require_channel_exists(body.channel_id)
    require_user_exists(body.user_id)
    require_channel_admin(body.channel_id, user_id)

    # Prevent duplicate memberships
    existing = get_user_membership(body.channel_id, body.user_id)
    if existing:
        raise HTTPException(status_code=409, detail="User is already a member of this channel")

    membership = Membership.create(body)
    return {"id": membership.id, **membership.data.model_dump()}


@router.delete("/{membership_id}")
async def delete_membership(membership_id: str, user_id: str = Depends(get_user_id)):
    """Remove a user from a channel. Only channel admins can remove members (and members can leave)."""
    membership = Membership.get(membership_id)
    if not membership:
        raise HTTPException(status_code=404, detail="Membership not found")

    # Allow if: the user is removing themselves, or the user is a channel admin
    is_self = membership.data.user_id == user_id
    if not is_self:
        require_channel_admin(membership.data.channel_id, user_id)

    deleted = Membership.delete(membership_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Membership not found")
    return {"ok": True}
