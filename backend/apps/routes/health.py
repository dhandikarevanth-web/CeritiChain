from fastapi import APIRouter, Depends
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Certificate, User
from ..services import blockchain

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        database_status = "connected"
    except Exception as exc:  # noqa: BLE001
        database_status = f"error: {str(exc)[:120]}"

    chain = blockchain.get_chain_info()
    return {
        "status": "ok",
        "version": settings.version,
        "database": database_status,
        "chain": {
            "configured": chain["configured"],
            "chain_id": chain["chain_id"],
            "contract_address": chain["contract_address"],
            "block_number": chain["block_number"],
        },
        "rpc_reachable": chain.get("reachable"),
        "ai_configured": bool(settings.gemini_api_key),
        "ai_provider": "gemini" if settings.gemini_api_key else "offline-guide",
        "ai_model": settings.gemini_model if settings.gemini_api_key else None,
        "ipfs_configured": bool(settings.ipfs_api_key),
        "demo_mode": settings.demo_mode,
        "max_upload_mb": settings.max_upload_mb,
    }


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    total = db.scalar(select(func.count()).select_from(Certificate)) or 0
    revoked = db.scalar(select(func.count()).select_from(Certificate).where(Certificate.status == "revoked")) or 0
    pending = db.scalar(select(func.count()).select_from(Certificate).where(Certificate.status == "pending")) or 0
    institutions = (
        db.scalar(
            select(func.count(func.distinct(Certificate.institution_name))).select_from(Certificate)
        )
        or 0
    )
    onchain = (
        db.scalar(
            select(func.count()).select_from(Certificate).where(Certificate.chain_mode == "onchain")
        )
        or 0
    )
    demo = db.scalar(select(func.count()).select_from(Certificate).where(Certificate.chain_mode == "demo")) or 0
    chain = blockchain.get_chain_info()
    return {
        "total_certificates": total,
        "active_certificates": total - revoked,
        "revoked_certificates": revoked,
        "pending_certificates": pending,
        "institutions": institutions,
        "onchain_certificates": onchain,
        "demo_certificates": demo,
        "chain_block_number": chain["block_number"],
        "chain_configured": chain["configured"],
    }
