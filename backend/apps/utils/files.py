"""Safe upload validation and naming."""
import re
import uuid
from pathlib import PurePosixPath

from fastapi import HTTPException, status

from ..config import settings

PDF_SIGNATURES = (b"%PDF-",)
ALLOWED_EXTENSIONS = {".pdf"}


def validate_pdf(content: bytes, filename: str | None) -> None:
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_upload_mb} MB limit",
        )
    if not any(content.startswith(sig) for sig in PDF_SIGNATURES):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File is not a valid PDF (missing %PDF header)")

    ext = PurePosixPath(filename or "").suffix.lower()
    if filename and ext and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are accepted")


def safe_stored_name(cert_id: str) -> str:
    # Server-generated name: never trust client filenames for paths.
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", cert_id)
    return f"{safe_id}-{uuid.uuid4().hex[:12]}.pdf"


def clean_display_name(filename: str | None, fallback: str) -> str:
    name = PurePosixPath(filename or "").name.strip() or fallback
    return re.sub(r"[^\w\s.\-()]", "_", name)[:200]
