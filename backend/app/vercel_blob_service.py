from __future__ import annotations

import logging
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

import httpx

from .config import _is_real_key, settings

logger = logging.getLogger(__name__)

VERCEL_BLOB_API_BASE = "https://blob.vercel-storage.com"


class VercelBlobConfigurationError(RuntimeError):
    """Raised loudly when STORAGE_BACKEND=vercel_blob is selected without a valid token."""


def is_vercel_blob_configured() -> bool:
    token = settings.blob_read_write_token
    if not _is_real_key(token):
        return False
    # Accept standard Vercel Blob tokens; flag non-blob tokens in warning logs at upload time
    return bool(token and len(token.strip()) >= 12)


def is_standard_blob_token(token: str | None) -> bool:
    return bool(token and token.strip().startswith("vercel_blob_rw_"))


async def upload_bytes_to_vercel_blob(
    data: bytes,
    filename: str,
    content_type: str = "application/octet-stream",
    folder: str = "evidence",
) -> dict[str, object]:
    """Upload real image/video bytes to Vercel Blob REST API using server-side token only."""
    if not data:
        raise ValueError("Cannot upload empty media payload to Vercel Blob.")

    token = settings.blob_read_write_token
    if not _is_real_key(token):
        raise VercelBlobConfigurationError(
            "STORAGE_BACKEND=vercel_blob requires a valid BLOB_READ_WRITE_TOKEN in server env."
        )
    assert token is not None
    if not is_standard_blob_token(token):
        logger.warning(
            "BLOB_READ_WRITE_TOKEN does not start with 'vercel_blob_rw_'. "
            "If uploads return HTTP 401/403, copy the store token from Vercel Dashboard -> Storage -> Blob."
        )

    suffix = Path(filename).suffix.lower() or ""
    safe_folder = folder.strip("/").replace("..", "") or "evidence"
    object_path = f"{safe_folder}/{uuid4()}{suffix}"
    encoded_path = quote(object_path, safe="/")
    upload_url = f"{VERCEL_BLOB_API_BASE}/{encoded_path}"

    headers = {
        "Authorization": f"Bearer {token.strip()}",
        "x-api-version": "7",
        "x-content-type": content_type,
        "x-add-random-suffix": "1",
        "Content-Type": content_type,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.put(upload_url, content=data, headers=headers)

    if resp.status_code >= 400:
        detail = resp.text[:300]
        raise VercelBlobConfigurationError(
            f"Vercel Blob upload failed (HTTP {resp.status_code}): {detail}"
        )

    payload = resp.json()
    public_url = str(payload.get("url") or "").strip()
    if not public_url.startswith("https://"):
        raise VercelBlobConfigurationError("Vercel Blob response did not return an https:// URL.")

    return {
        "storage_url": public_url,
        "storage_path": str(payload.get("pathname") or object_path),
        "media_type": str(payload.get("contentType") or content_type),
        "size_bytes": len(data),
    }
