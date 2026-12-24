"""Optional IPFS pinning (Pinata-compatible). Returns None when not configured or on failure."""
import httpx

from ..config import settings


def pin_file(content: bytes, filename: str) -> tuple[str | None, str | None]:
    """Returns (cid, error_message). Never raises."""
    if not settings.ipfs_api_key:
        return None, None
    try:
        response = httpx.post(
            settings.ipfs_api_url,
            headers={"Authorization": f"Bearer {settings.ipfs_api_key}"},
            files={"file": (filename, content, "application/pdf")},
            data={"pinataMetadata": '{"name":"certichain-certificate"}'},
            timeout=25,
        )
        response.raise_for_status()
        cid = response.json().get("IpfsHash")
        return cid, None if cid else "IPFS response contained no CID"
    except Exception as exc:  # noqa: BLE001
        return None, f"IPFS upload failed: {str(exc)[:160]}"
