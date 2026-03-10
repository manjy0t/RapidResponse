from datetime import datetime, timezone
from typing import ClassVar

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class MembershipData(BaseModel):
    channel_id: str
    user_id: str
    role: str = "member"
    joined_at: str = ""

    def __init__(self, **data):
        super().__init__(**data)
        if not self.joined_at:
            self.joined_at = datetime.now(timezone.utc).isoformat()


class Membership(BaseModelCouchbase[MembershipData]):
    _collection_name: ClassVar[str] = "memberships"
