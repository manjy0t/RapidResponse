from datetime import datetime, timezone
from typing import ClassVar

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class ChannelData(BaseModel):
    name: str
    description: str = ""
    created_by: str = ""
    created_at: str = ""
    workspace_id: str = ""
    is_dm: bool = False
    is_private: bool = False
    topic: str = ""

    def __init__(self, **data):
        super().__init__(**data)
        if not self.created_at:
            self.created_at = datetime.now(timezone.utc).isoformat()


class Channel(BaseModelCouchbase[ChannelData]):
    _collection_name: ClassVar[str] = "channels"
