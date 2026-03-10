from datetime import datetime, timezone
from typing import ClassVar, Optional

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class UserData(BaseModel):
    name: str
    email: str
    password: str = ""
    role: str = "member"
    created_at: str = ""

    def __init__(self, **data):
        super().__init__(**data)
        if not self.created_at:
            self.created_at = datetime.now(timezone.utc).isoformat()


class User(BaseModelCouchbase[UserData]):
    _collection_name: ClassVar[str] = "users"
