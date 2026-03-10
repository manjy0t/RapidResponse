from datetime import datetime, timezone
from typing import ClassVar, Optional

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class SourceData(BaseModel):
    title: str
    content: str
    locked_by: Optional[str] = None
    created_by: str = ""
    created_at: str = ""
    updated_at: str = ""

    def __init__(self, **data):
        super().__init__(**data)
        now = datetime.now(timezone.utc).isoformat()
        if not self.created_at:
            self.created_at = now
        if not self.updated_at:
            self.updated_at = now


class Source(BaseModelCouchbase[SourceData]):
    _collection_name: ClassVar[str] = "sources"
