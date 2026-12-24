"""Public verification endpoints: by certificate ID and by PDF upload (SHA-256 hash)."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import VerificationResult
from ..services.hashing import sha256_bytes
from ..services.verification import verify
from ..utils.files import validate_pdf

router = APIRouter(prefix="/api/verify", tags=["verification"])


@router.get("/{cert_id}", response_model=VerificationResult)
def verify_by_id(cert_id: str, db: Session = Depends(get_db)):
    if not cert_id.strip():
        raise HTTPException(status_code=422, detail="Certificate ID is required")
    return verify(db, cert_id=cert_id)


@router.post("/upload", response_model=VerificationResult)
def verify_by_upload(
    file: UploadFile = File(...),
    cert_id: str | None = Form(default=None),
    db: Session = Depends(get_db),
):
    from ..config import settings

    content = file.file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    validate_pdf(content, file.filename)
    return verify(db, cert_id=(cert_id or None), file_hash=sha256_bytes(content))
