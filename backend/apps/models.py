"""Off-chain metadata models. Only hashes and references live on-chain."""
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="employer")  # institution | student | employer
    organization: Mapped[str | None] = mapped_column(String(160), nullable=True)
    student_ref: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    wallet_address: Mapped[str | None] = mapped_column(String(42), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class Certificate(Base):
    __tablename__ = "certificates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cert_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    student_name: Mapped[str] = mapped_column(String(160), nullable=False)
    student_ref: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    course: Mapped[str] = mapped_column(String(200), nullable=False)
    institution_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    issue_date: Mapped[str] = mapped_column(String(10), nullable=False)  # YYYY-MM-DD
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_sha256: Mapped[str] = mapped_column(String(66), unique=True, index=True, nullable=False)  # 0x + 64 hex
    file_size: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # "pending" = waiting for wallet tx confirmation, "issued" = active, "revoked"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    # "onchain" = registered on chain, "demo" = clearly labelled simulated record
    chain_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="onchain")
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    issuer_address: Mapped[str | None] = mapped_column(String(42), nullable=True)
    tx_hash: Mapped[str | None] = mapped_column(String(66), nullable=True)
    block_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    revoke_tx_hash: Mapped[str | None] = mapped_column(String(66), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoke_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)

    ipfs_cid: Mapped[str | None] = mapped_column(String(120), nullable=True)
    metadata_uri: Mapped[str | None] = mapped_column(String(255), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
