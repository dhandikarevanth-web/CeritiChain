"""Certificate ID generation: CC-YYYY-XXXXXX using a cryptographically random suffix."""
import secrets
from datetime import datetime, timezone

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def new_cert_id() -> str:
    year = datetime.now(timezone.utc).year
    suffix = "".join(secrets.choice(ALPHABET) for _ in range(6))
    return f"CC-{year}-{suffix}"


def normalize_cert_id(value: str) -> str:
    return value.strip().upper()
