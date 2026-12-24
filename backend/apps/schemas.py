"""Pydantic request/response models."""
from typing import Any, Literal

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    role: Literal["institution", "student", "employer"] = "employer"
    organization: str | None = Field(default=None, max_length=160)
    student_ref: str | None = Field(default=None, max_length=80)


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    role: str
    organization: str | None = None
    student_ref: str | None = None
    wallet_address: str | None = None
    is_demo: bool = False


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class CertificatePublic(BaseModel):
    """Safe-to-display certificate details (never includes file paths)."""

    cert_id: str
    student_name: str
    student_ref: str | None = None
    course: str
    institution_name: str
    issue_date: str
    description: str | None = None
    status: str
    chain_mode: str
    is_demo: bool = False
    file_sha256: str
    file_size: int = 0
    file_name: str | None = None
    issuer_address: str | None = None
    tx_hash: str | None = None
    block_number: int | None = None
    revoke_tx_hash: str | None = None
    revoke_reason: str | None = None
    revoked_at: str | None = None
    created_at: str | None = None
    ipfs_cid: str | None = None
    metadata_uri: str | None = None
    verify_url: str | None = None


class CertificateListResponse(BaseModel):
    items: list[CertificatePublic]
    total: int


class ConfirmIssueRequest(BaseModel):
    tx_hash: str = Field(pattern=r"^0x[0-9a-fA-F]{64}$")
    issuer_address: str | None = None


class RevokeRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=255)
    tx_hash: str | None = Field(default=None, pattern=r"^0x[0-9a-fA-F]{64}$")


class VerificationCertificate(BaseModel):
    cert_id: str | None = None
    student_name: str | None = None
    course: str | None = None
    institution_name: str | None = None
    issue_date: str | None = None
    status: str | None = None
    issuer_address: str | None = None
    tx_hash: str | None = None
    block_number: int | None = None
    file_sha256: str | None = None
    revoked_at: str | None = None
    revoke_reason: str | None = None
    metadata_uri: str | None = None


class VerificationChainInfo(BaseModel):
    configured: bool
    chain_id: int | None = None
    contract_address: str | None = None
    block_number: int | None = None


class VerificationResult(BaseModel):
    # verified | revoked | not_found | hash_mismatch | pending | demo_verified | demo_revoked
    status: str
    verified: bool
    chain_mode: str  # onchain | demo | none
    headline: str
    message: str
    certificate: VerificationCertificate | None = None
    reasons: list[str] = []
    checked_hash: str | None = None
    checked_cert_id: str | None = None
    chain: VerificationChainInfo
    checked_at: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=8000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)


class ChatResponse(BaseModel):
    reply: str
    source: Literal["gemini", "fallback"]
    model: str | None = None
    error: str | None = None


class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    chain: VerificationChainInfo
    ai_configured: bool
    ai_provider: str
    ipfs_configured: bool
    demo_mode: bool
    rpc_reachable: bool | None = None
    extra: dict[str, Any] = {}
