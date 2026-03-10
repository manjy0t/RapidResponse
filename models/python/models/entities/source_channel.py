from typing import ClassVar

from pydantic import BaseModel

from clients.couchbase import BaseModelCouchbase


class SourceChannelData(BaseModel):
    source_id: str
    channel_id: str


class SourceChannel(BaseModelCouchbase[SourceChannelData]):
    _collection_name: ClassVar[str] = "source_channels"
