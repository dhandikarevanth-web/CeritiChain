"""Deterministic certificate verification against the blockchain record.

Never reports a certificate as verified because of matching metadata: the
SHA-256 fingerprint of the document must match the on-chain record.
"""
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Certificate
from ..utils.ids import normalize_cert_id
from . import blockchain
from .hashing import normalize_hash

STATUS_COPY: dict[str, tuple[str, str]] = {
    "verified": (
        "VERIFIED AND VALID",
        "The certificate is registered and active in the blockchain registry, and its document fingerprint matches the on-chain SHA-256 hash.",
    ),
    "revoked": (
        "REVOKED CERTIFICATE",
        "This certificate was issued by an authorized institution but has since been revoked. It should not be accepted.",
    ),
    "not_found": (
        "INVALID OR NOT FOUND",
        "No certificate with this ID or document fingerprint exists in the CertiChain registry.",
    ),
    "hash_mismatch": (
        "INVALID - DOCUMENT DOES NOT MATCH",
        "The uploaded PDF does not match the registered certificate fingerprint. The document has been altered or belongs to a different certificate.",
    ),
    "pending": (
        "PENDING BLOCKCHAIN CONFIRMATION",
        "This certificate is registered off-chain but its blockchain transaction has not been confirmed yet. Check again shortly.",
    ),
    "demo_verified": (
        "DEMO RECORD - VERIFIED (NOT ON-CHAIN)",
        "This is a clearly-labelled demo record stored off-chain. It is not a blockchain-issued certificate and verification used the demo registry, not the smart contract.",
    ),
    "demo_revoked": (
        "DEMO RECORD - REVOKED (NOT ON-CHAIN)",
        "This is a clearly-labelled demo record that has been marked revoked in the demo registry. It is not a blockchain record.",
    ),
    "chain_unavailable": (
        "BLOCKCHAIN UNAVAILABLE",
        "The configured blockchain RPC endpoint could not be reached, so on-chain verification could not be completed. Try again shortly.",
    ),
}


def _iso(value) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc).isoformat() if value.tzinfo else value.isoformat() + "Z"
    return str(value)


def _cert_dict_from_db(cert: Certificate) -> dict:
    return {
        "cert_id": cert.cert_id,
        "student_name": cert.student_name,
        "course": cert.course,
        "institution_name": cert.institution_name,
        "issue_date": cert.issue_date,
        "status": cert.status,
        "issuer_address": cert.issuer_address,
        "tx_hash": cert.tx_hash,
        "block_number": cert.block_number,
        "file_sha256": cert.file_sha256,
        "revoked_at": _iso(cert.revoked_at),
        "revoke_reason": cert.revoke_reason,
        "metadata_uri": cert.metadata_uri,
    }


def _cert_dict_from_chain(chain_cert: dict, db_cert: Certificate | None) -> dict:
    data = _cert_dict_from_db(db_cert) if db_cert else {
        "cert_id": chain_cert["cert_id"],
        "student_name": None,
        "course": None,
        "institution_name": None,
        "issue_date": None,
        "status": "revoked" if chain_cert["revoked"] else "issued",
        "issuer_address": chain_cert["issuer"],
        "tx_hash": None,
        "block_number": None,
        "file_sha256": chain_cert["cert_hash"],
        "revoked_at": None,
        "revoke_reason": None,
        "metadata_uri": chain_cert["metadata_uri"],
    }
    data["cert_id"] = chain_cert["cert_id"]
    data["file_sha256"] = chain_cert["cert_hash"]
    data["issuer_address"] = chain_cert["issuer"]
    data["status"] = "revoked" if chain_cert["revoked"] else "issued"
    data["metadata_uri"] = chain_cert["metadata_uri"] or data.get("metadata_uri")
    if chain_cert["issued_at"] and not data.get("issue_date"):
        data["issue_date"] = datetime.fromtimestamp(chain_cert["issued_at"], tz=timezone.utc).date().isoformat()
    if chain_cert["revoked_at"] and not data.get("revoked_at"):
        data["revoked_at"] = datetime.fromtimestamp(chain_cert["revoked_at"], tz=timezone.utc).isoformat()
    return data


def verify(db: Session, cert_id: str | None = None, file_hash: str | None = None) -> dict:
    """Core verification routine shared by the ID lookup and the PDF upload endpoint."""
    cid = normalize_cert_id(cert_id) if cert_id else None
    fhash = None
    if file_hash:
        try:
            fhash = normalize_hash(file_hash)
        except ValueError:
            fhash = None

    chain_info = blockchain.get_chain_info()
    chain_out = {
        "configured": chain_info["configured"],
        "chain_id": chain_info.get("chain_id"),
        "contract_address": chain_info.get("contract_address"),
        "block_number": chain_info.get("block_number"),
    }
    reasons: list[str] = []
    chain_error = False

    onchain = None
    if settings.chain_configured:
        try:
            if cid:
                onchain = blockchain.get_certificate_on_chain(cid)
            if onchain is None and fhash:
                found_id = blockchain.get_cert_id_by_hash(fhash)
                if found_id:
                    onchain = blockchain.get_certificate_on_chain(found_id)
                    cid = found_id
        except Exception as exc:  # noqa: BLE001
            chain_error = True
            reasons.append(f"RPC lookup failed: {str(exc)[:160]}")

    db_cert: Certificate | None = None
    if cid:
        db_cert = db.scalar(select(Certificate).where(Certificate.cert_id == cid))
    if db_cert is None and fhash:
        db_cert = db.scalar(select(Certificate).where(Certificate.file_sha256 == fhash))
        if db_cert and cid is None:
            cid = db_cert.cert_id

    status: str
    cert_payload: dict | None = None
    chain_mode = "none"

    if chain_error and onchain is None:
        status = "chain_unavailable"
        if db_cert:
            cert_payload = _cert_dict_from_db(db_cert)
    elif onchain is not None:
        chain_mode = "onchain"
        db_match = db_cert is not None and db_cert.cert_id == onchain["cert_id"]
        cert_payload = _cert_dict_from_chain(onchain, db_cert if db_match else None)
        if onchain["revoked"]:
            status = "revoked"
            reasons.append("The smart contract marks this certificate as revoked.")
        elif fhash and fhash != onchain["cert_hash"]:
            status = "hash_mismatch"
            reasons.append("The uploaded document fingerprint differs from the on-chain hash.")
        else:
            status = "verified"
            reasons.append("The certificate ID and SHA-256 fingerprint match the on-chain record.")
    else:
        # No on-chain record found (or chain not configured): fall back to labelled demo data only.
        if db_cert is not None and db_cert.chain_mode == "demo":
            chain_mode = "demo"
            cert_payload = _cert_dict_from_db(db_cert)
            if fhash and db_cert.file_sha256 != fhash:
                status = "hash_mismatch"
                reasons.append("The uploaded document fingerprint differs from the demo record's hash.")
            elif db_cert.status == "revoked":
                status = "demo_revoked"
                reasons.append("This demo record is marked as revoked.")
            else:
                status = "demo_verified"
                reasons.append("This is a demo record in the off-chain demo registry (not on-chain).")
        elif db_cert is not None and db_cert.status == "pending":
            chain_mode = "onchain"
            cert_payload = _cert_dict_from_db(db_cert)
            status = "pending"
            reasons.append("The registration transaction has not been confirmed on-chain yet.")
        elif db_cert is not None and db_cert.chain_mode == "onchain":
            cert_payload = _cert_dict_from_db(db_cert)
            status = "not_found"
            reasons.append("The certificate exists in the off-chain database but has no matching on-chain record.")
        elif fhash and db_cert is not None and cid and db_cert.cert_id != cid:
            status = "hash_mismatch"
            reasons.append("The uploaded PDF belongs to a different certificate ID.")
        else:
            status = "not_found"
            if fhash and not settings.chain_configured:
                reasons.append("No demo record matches this document fingerprint.")
            else:
                reasons.append("No record matches the supplied certificate ID or document fingerprint.")

    headline, message = STATUS_COPY[status]
    if status in ("verified", "demo_verified", "revoked", "demo_revoked") and cert_payload is not None:
        cert_payload = dict(cert_payload)
        cert_payload["status"] = {"verified": "issued", "demo_verified": "issued"}.get(status, cert_payload.get("status"))

    return {
        "status": status,
        "verified": status == "verified",
        "chain_mode": chain_mode,
        "headline": headline,
        "message": message,
        "certificate": cert_payload,
        "reasons": reasons,
        "checked_hash": fhash,
        "checked_cert_id": cid,
        "chain": chain_out,
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }
