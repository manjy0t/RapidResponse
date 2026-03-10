from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, ValidationError
from models.entities import Source, SourceData, SourceChannel, SourceChannelData
from utils.access_control import get_user_id

router = APIRouter(prefix="/api/sources")


class ShareRequest(BaseModel):
    channel_id: str


class UpdateRequest(BaseModel):
    title: str | None = None
    content: str | None = None


def _get_source_or_404(source_id: str) -> Source:
    source = Source.get(source_id)
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    return source


@router.get("/")
async def list_sources(user_id: str = Depends(get_user_id)):
    keyspace = Source.get_keyspace()
    rows = keyspace.list()
    sources = []
    for row in rows:
        data_dict = row.get("sources")
        if not data_dict:
            continue
        try:
            sources.append({"id": row["id"], **SourceData(**data_dict).model_dump()})
        except (ValidationError, KeyError):
            continue
    return sources


@router.post("/")
async def create_source(body: SourceData, user_id: str = Depends(get_user_id)):
    body.created_by = user_id
    source = Source.create(body)
    return {"id": source.id, **source.data.model_dump()}


@router.get("/search")
async def search_sources(q: str, channel_id: str | None = None, user_id: str = Depends(get_user_id)):
    """Basic RAG: keyword search across sources, optionally filtered to a channel."""
    if not q.strip():
        return []

    # If channel_id provided, only search sources shared to that channel
    source_ids = None
    if channel_id:
        sc_ks = SourceChannel.get_keyspace()
        sc_rows = sc_ks.query(
            f"SELECT source_channels.source_id FROM ${{keyspace}} WHERE source_channels.channel_id = $channel_id",
            channel_id=channel_id,
        )
        source_ids = [r["source_id"] for r in sc_rows]
        if not source_ids:
            return []

    # Search sources by keyword (case-insensitive)
    ks = Source.get_keyspace()
    query_str = f"SELECT META().id, sources.* FROM ${{keyspace}} WHERE (LOWER(sources.content) LIKE $pattern OR LOWER(sources.title) LIKE $pattern)"

    if source_ids:
        keys_str = ", ".join([f'"{sid}"' for sid in source_ids])
        query_str += f" AND META().id IN [{keys_str}]"

    query_str += " LIMIT 10"

    pattern = f"%{q.strip().lower()}%"
    rows = ks.query(query_str, pattern=pattern)

    results = []
    for row in rows:
        data = {k: v for k, v in row.items() if k != "id"}
        content = data.get("content", "")
        # Extract a snippet around the match
        lower_content = content.lower()
        idx = lower_content.find(q.strip().lower())
        if idx >= 0:
            start = max(0, idx - 80)
            end = min(len(content), idx + len(q) + 80)
            snippet = ("..." if start > 0 else "") + content[start:end] + ("..." if end < len(content) else "")
        else:
            snippet = content[:160] + ("..." if len(content) > 160 else "")

        results.append({
            "id": row["id"],
            "title": data.get("title", ""),
            "snippet": snippet,
        })

    return results


@router.get("/{source_id}")
async def get_source(source_id: str, user_id: str = Depends(get_user_id)):
    source = _get_source_or_404(source_id)
    return {"id": source.id, **source.data.model_dump()}


@router.put("/{source_id}")
async def update_source(source_id: str, body: UpdateRequest, user_id: str = Depends(get_user_id)):
    source = _get_source_or_404(source_id)

    if source.data.locked_by and source.data.locked_by != user_id:
        raise HTTPException(status_code=409, detail="Source is locked by another user")

    data_dict = source.data.model_dump()
    if body.title is not None:
        data_dict["title"] = body.title
    if body.content is not None:
        data_dict["content"] = body.content
    data_dict["updated_at"] = datetime.now(timezone.utc).isoformat()

    updated = Source(id=source_id, data=SourceData(**data_dict))
    Source.update(updated)
    return {"id": source_id, **updated.data.model_dump()}


@router.delete("/{source_id}")
async def delete_source(source_id: str, user_id: str = Depends(get_user_id)):
    deleted = Source.delete(source_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Source not found")
    return {"ok": True}


@router.post("/{source_id}/lock")
async def lock_source(source_id: str, user_id: str = Depends(get_user_id)):
    source = _get_source_or_404(source_id)

    if source.data.locked_by and source.data.locked_by != user_id:
        raise HTTPException(status_code=409, detail="Source is already locked by another user")

    data_dict = source.data.model_dump()
    data_dict["locked_by"] = user_id
    data_dict["updated_at"] = datetime.now(timezone.utc).isoformat()

    updated = Source(id=source_id, data=SourceData(**data_dict))
    Source.update(updated)
    return {"id": source_id, **updated.data.model_dump()}


@router.post("/{source_id}/unlock")
async def unlock_source(source_id: str, user_id: str = Depends(get_user_id)):
    source = _get_source_or_404(source_id)

    if source.data.locked_by != user_id:
        raise HTTPException(status_code=403, detail="Only the lock holder can unlock")

    data_dict = source.data.model_dump()
    data_dict["locked_by"] = None
    data_dict["updated_at"] = datetime.now(timezone.utc).isoformat()

    updated = Source(id=source_id, data=SourceData(**data_dict))
    Source.update(updated)
    return {"id": source_id, **updated.data.model_dump()}


@router.get("/{source_id}/channels")
async def get_source_channels(source_id: str, user_id: str = Depends(get_user_id)):
    keyspace = SourceChannel.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id, source_channels.* FROM ${{keyspace}} WHERE source_channels.source_id = $source_id",
        source_id=source_id,
    )
    return [{"id": row["id"], **{k: v for k, v in row.items() if k != "id"}} for row in rows]


@router.post("/{source_id}/share")
async def share_source(source_id: str, body: ShareRequest, user_id: str = Depends(get_user_id)):
    sc = SourceChannel.create(SourceChannelData(source_id=source_id, channel_id=body.channel_id))
    return {"id": sc.id, **sc.data.model_dump()}


@router.delete("/{source_id}/share/{channel_id}")
async def unshare_source(source_id: str, channel_id: str, user_id: str = Depends(get_user_id)):
    keyspace = SourceChannel.get_keyspace()
    rows = keyspace.query(
        f"SELECT META().id FROM ${{keyspace}} WHERE source_channels.source_id = $source_id AND source_channels.channel_id = $channel_id",
        source_id=source_id,
        channel_id=channel_id,
    )
    for row in rows:
        SourceChannel.delete(row["id"])
    return {"ok": True}
