"""Certificate issuance, listing, download, on-chain confirmation, revocation and QR."""
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Certificate, User
from ..schemas import (
    CertificateListResponse,
    CertificatePublic,
    ConfirmIssueRequest,
    RevokeRequest,
)
from ..services import blockchain, ipfs
from ..services.hashing import sha256_bytes
from ..services.qr import qr_data_uri, qr_png_bytes, verification_url
from ..utils.files import clean_display_name, safe_stored_name, validate_pdf
from ..utils.ids import new_cert_id, normalize_cert_id
from ..utils.security import get_current_user, require_role

router = APIRouter(prefix="/api/certificates", tags=["certificates"])


def _iso(value) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc).isoformat() if value.tzinfo else value.isoformat() + "Z"
    return str(value)


def to_public(cert: Certificate, include_private: bool = False) -> CertificatePublic:
    return CertificatePublic(
        cert_id=cert.cert_id,
        student_name=cert.student_name,
        student_ref=cert.student_ref if include_private else None,
        course=cert.course,
        institution_name=cert.institution_name,
        issue_date=cert.issue_date,
        description=cert.description,
        status=cert.status,
        chain_mode=cert.chain_mode,
        is_demo=cert.is_demo,
        file_sha256=cert.file_sha256,
        file_size=cert.file_size,
        file_name=cert.file_name,
        issuer_address=cert.issuer_address,
        tx_hash=cert.tx_hash,
        block_number=cert.block_number,
        revoke_tx_hash=cert.revoke_tx_hash,
        revoke_reason=cert.revoke_reason,
        revoked_at=_iso(cert.revoked_at),
        created_at=_iso(cert.created_at),
        ipfs_cid=cert.ipfs_cid,
        metadata_uri=cert.metadata_uri,
        verify_url=verification_url(cert.cert_id),
    )


def _get_or_404(db: Session, cert_id: str) -> Certificate:
    cert = db.scalar(select(Certificate).where(Certificate.cert_id == normalize_cert_id(cert_id)))
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found")
    return cert


def _can_access(user: User, cert: Certificate) -> bool:
    if user.role == "employer":
        return True
    if user.role == "institution":
        return user.organization == cert.institution_name
    if user.role == "student":
        return bool(user.student_ref) and user.student_ref == cert.student_ref
    return False


def _unique_cert_id(db: Session) -> str:
    for _ in range(10):
        candidate = new_cert_id()
        exists = db.scalar(select(Certificate.id).where(Certificate.cert_id == candidate))
        if not exists:
            return candidate
    raise HTTPException(status_code=500, detail="Could not generate a unique certificate ID")


@router.post("", response_model=CertificatePublic, status_code=201)
def issue_certificate(
    student_name: str = Form(..., min_length=2, max_length=160),
    student_ref: str = Form(..., min_length=2, max_length=80),
    course: str = Form(..., min_length=2, max_length=200),
    issue_date: str = Form(...),
    institution_name: str | None = Form(default=None),
    description: str | None = Form(default=None, max_length=500),
    registration_mode: str = Form(default="auto"),
    file: UploadFile = File(...),
    user: User = Depends(require_role("institution")),
    db: Session = Depends(get_db),
):
    # --- input validation -------------------------------------------------
    try:
        parsed_date = date.fromisoformat(issue_date)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Issue date must use the YYYY-MM-DD format") from exc
    if parsed_date > date.today():
        raise HTTPException(status_code=422, detail="Issue date cannot be in the future")

    org = (institution_name or user.organization or "").strip()
    if not org:
        raise HTTPException(status_code=422, detail="Institution name is required")

    # --- secure file handling --------------------------------------------
    max_bytes = settings.max_upload_mb * 1024 * 1024
    content = file.file.read(max_bytes + 1)
    validate_pdf(content, file.filename)
    file_hash = sha256_bytes(content)

    duplicate = db.scalar(select(Certificate).where(Certificate.file_sha256 == file_hash))
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail=f"This exact document is already registered as certificate {duplicate.cert_id} (duplicate certificate rejected)",
        )

    # --- decide registration mode ----------------------------------------
    mode = (registration_mode or "auto").lower()
    if mode == "auto":
        mode = "onchain" if settings.chain_configured else "demo"
    if mode == "onchain" and not settings.chain_configured:
        raise HTTPException(
            status_code=503,
            detail="Blockchain is not configured (RPC_URL / CONTRACT_ADDRESS missing). Use demo mode or configure the chain.",
        )
    if mode == "demo" and not settings.demo_mode:
        raise HTTPException(status_code=400, detail="Demo registration is disabled on this server")

    cert_id = _unique_cert_id(db)
    stored_name = safe_stored_name(cert_id)
    (settings.upload_dir / stored_name).write_bytes(content)

    cid, ipfs_error = ipfs.pin_file(content, f"{cert_id}.pdf")
    metadata_uri = f"ipfs://{cid}" if cid else f"certichain://{cert_id}"

    cert = Certificate(
        cert_id=cert_id,
        student_name=student_name.strip(),
        student_ref=student_ref.strip(),
        course=course.strip(),
        institution_name=org,
        issue_date=issue_date,
        description=(description or "").strip() or None,
        file_name=clean_display_name(file.filename, f"{cert_id}.pdf"),
        stored_name=stored_name,
        file_sha256=file_hash,
        file_size=len(content),
        status="pending" if mode == "onchain" else "issued",
        chain_mode=mode,
        is_demo=(mode == "demo"),
        ipfs_cid=cid,
        metadata_uri=metadata_uri,
    )
    db.add(cert)
    db.commit()
    db.refresh(cert)
    payload = to_public(cert, include_private=True)
    if ipfs_error:
        payload.description = (payload.description or "") + f" [IPFS warning: {ipfs_error}]"
    return payload


@router.get("", response_model=CertificateListResponse)
def list_certificates(
    q: str | None = Query(default=None, max_length=120),
    status_filter: str | None = Query(default=None, alias="status"),
    chain_mode: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Certificate)
    if user.role == "institution":
        stmt = stmt.where(Certificate.institution_name == (user.organization or user.name))
    elif user.role == "student":
        if not user.student_ref:
            return CertificateListResponse(items=[], total=0)
        stmt = stmt.where(Certificate.student_ref == user.student_ref)

    if status_filter and status_filter != "all":
        stmt = stmt.where(Certificate.status == status_filter)
    if chain_mode and chain_mode != "all":
        stmt = stmt.where(Certificate.chain_mode == chain_mode)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Certificate.cert_id.ilike(like),
                Certificate.student_name.ilike(like),
                Certificate.student_ref.ilike(like),
                Certificate.course.ilike(like),
                Certificate.institution_name.ilike(like),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Certificate.id.desc()).limit(limit).offset(offset)).all()
    return CertificateListResponse(items=[to_public(r, include_private=True) for r in rows], total=total)


@router.get("/{cert_id}", response_model=CertificatePublic)
def get_certificate(cert_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cert = _get_or_404(db, cert_id)
    if not _can_access(user, cert):
        raise HTTPException(status_code=403, detail="You do not have access to this certificate")
    return to_public(cert, include_private=True)


@router.get("/{cert_id}/download")
def download_certificate(cert_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cert = _get_or_404(db, cert_id)
    if not _can_access(user, cert):
        raise HTTPException(status_code=403, detail="You do not have access to this certificate")
    path = settings.upload_dir / cert.stored_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Certificate file is missing from storage")
    return FileResponse(path, media_type="application/pdf", filename=cert.file_name or f"{cert.cert_id}.pdf")


@router.post("/{cert_id}/confirm", response_model=CertificatePublic)
def confirm_issuance(
    cert_id: str,
    payload: ConfirmIssueRequest,
    user: User = Depends(require_role("institution")),
    db: Session = Depends(get_db),
):
    """Called after the institution's wallet sends issueCertificate(). The backend
    verifies the receipt and that the on-chain record matches the stored hash."""
    cert = _get_or_404(db, cert_id)
    if cert.institution_name != (user.organization or user.name):
        raise HTTPException(status_code=403, detail="This certificate belongs to another institution")
    if not settings.chain_configured:
        raise HTTPException(status_code=503, detail="Blockchain is not configured on this server")

    try:
        receipt = blockchain.get_transaction_receipt(payload.tx_hash)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Could not reach the RPC endpoint: {str(exc)[:120]}") from exc
    if receipt is None:
        raise HTTPException(status_code=400, detail="Transaction not found or not mined yet. Wait for confirmation and try again.")
    if receipt["status"] != 1:
        raise HTTPException(status_code=400, detail="The blockchain transaction failed (status 0)")
    if receipt["to"] and settings.contract_address and receipt["to"].lower() != settings.contract_address.lower():
        raise HTTPException(status_code=400, detail="Transaction was not sent to the CertiChain contract")

    try:
        record = blockchain.get_certificate_on_chain(cert.cert_id)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Could not read the contract record: {str(exc)[:120]}") from exc
    if record is None:
        raise HTTPException(status_code=400, detail="The contract has no certificate with this ID yet")
    if record["cert_hash"].lower() != cert.file_sha256.lower():
        raise HTTPException(status_code=400, detail="On-chain hash does not match the stored document fingerprint")
    if record["issuer"].lower() != (receipt["from"] or "").lower():
        raise HTTPException(status_code=400, detail="Transaction sender does not match the registered issuer")

    cert.tx_hash = payload.tx_hash.lower()
    cert.block_number = int(receipt["block_number"]) if receipt["block_number"] is not None else None
    cert.issuer_address = record["issuer"]
    cert.status = "issued"
    cert.chain_mode = "onchain"
    cert.is_demo = False
    if record.get("metadata_uri"):
        cert.metadata_uri = record["metadata_uri"]
    db.commit()
    db.refresh(cert)
    return to_public(cert, include_private=True)


@router.post("/{cert_id}/revoke", response_model=CertificatePublic)
def revoke_certificate(
    cert_id: str,
    payload: RevokeRequest,
    user: User = Depends(require_role("institution")),
    db: Session = Depends(get_db),
):
    cert = _get_or_404(db, cert_id)
    if cert.institution_name != (user.organization or user.name):
        raise HTTPException(status_code=403, detail="This certificate belongs to another institution")
    if cert.status == "revoked":
        raise HTTPException(status_code=409, detail="Certificate is already revoked")

    if cert.chain_mode == "onchain" and settings.chain_configured:
        if not payload.tx_hash:
            raise HTTPException(
                status_code=400,
                detail="A blockchain transaction hash is required: call revokeCertificate() from the institution wallet first",
            )
        try:
            receipt = blockchain.get_transaction_receipt(payload.tx_hash)
            record = blockchain.get_certificate_on_chain(cert.cert_id)
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=502, detail=f"Could not reach the RPC endpoint: {str(exc)[:120]}") from exc
        if receipt is None or receipt["status"] != 1:
            raise HTTPException(status_code=400, detail="Revocation transaction is missing or failed")
        if record is None or not record["revoked"]:
            raise HTTPException(status_code=400, detail="The contract does not show this certificate as revoked")
        cert.revoke_tx_hash = payload.tx_hash.lower()
    elif cert.chain_mode == "onchain" and not settings.chain_configured:
        raise HTTPException(
            status_code=503,
            detail="This certificate is registered on-chain but the server has no RPC configured, so revocation cannot be verified",
        )
    # demo records: revocation is recorded in the off-chain demo registry only

    cert.status = "revoked"
    cert.revoke_reason = payload.reason.strip()
    cert.revoked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(cert)
    return to_public(cert, include_private=True)


@router.get("/{cert_id}/qr")
def certificate_qr(cert_id: str, format: str = Query(default="png"), db: Session = Depends(get_db)):
    cert = _get_or_404(db, cert_id)
    url = verification_url(cert.cert_id)
    if format == "json":
        return JSONResponse({"cert_id": cert.cert_id, "verify_url": url, "data_uri": qr_data_uri(url)})
    return Response(content=qr_png_bytes(url), media_type="image/png", headers={"Cache-Control": "no-store"})
