"""SHA-256 document fingerprinting."""
import hashlib
from pathlib import Path


def sha256_bytes(content: bytes) -> str:
    return "0x" + hashlib.sha256(content).hexdigest()


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return "0x" + digest.hexdigest()


def normalize_hash(value: str) -> str:
    value = value.strip().lower()
    if not value.startswith("0x"):
        value = "0x" + value
    if len(value) != 66:
        raise ValueError("A SHA-256 hash must be 64 hex characters (0x + 64)")
    int(value[2:], 16)  # validates hex
    return value
