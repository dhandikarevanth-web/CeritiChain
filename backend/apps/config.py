"""Configuration loaded from environment variables (root .env is read automatically)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(ROOT_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")


def _bool(value: str | None, default: bool) -> bool:
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    """Values are read at call time so tests can override env variables."""

    @property
    def app_name(self) -> str:
        return "CertiChain API"

    @property
    def version(self) -> str:
        return "1.0.0"

    @property
    def database_url(self) -> str:
        url = os.getenv("DATABASE_URL", "").strip()
        if not url:
            data_dir = BACKEND_DIR / "data"
            data_dir.mkdir(parents=True, exist_ok=True)
            return f"sqlite:///{data_dir / 'certichain.db'}"
        if url.startswith("sqlite:///"):
            Path(url.replace("sqlite:///", "")).parent.mkdir(parents=True, exist_ok=True)
        return url

    @property
    def rpc_url(self) -> str:
        return os.getenv("RPC_URL", "").strip()

    @property
    def chain_id(self) -> int:
        try:
            return int(os.getenv("CHAIN_ID", "0") or 0)
        except ValueError:
            return 0

    @property
    def contract_address(self) -> str:
        return os.getenv("CONTRACT_ADDRESS", "").strip()

    @property
    def chain_configured(self) -> bool:
        return bool(self.rpc_url and self.contract_address)

    @property
    def frontend_url(self) -> str:
        return os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

    @property
    def upload_dir(self) -> Path:
        raw = os.getenv("UPLOAD_DIR", "").strip()
        path = Path(raw) if raw else BACKEND_DIR / "storage" / "certificates"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def max_upload_mb(self) -> int:
        return int(os.getenv("MAX_UPLOAD_MB", "10") or 10)

    @property
    def secret_key(self) -> str:
        return os.getenv("SECRET_KEY", "dev-insecure-secret-change-me")

    @property
    def token_ttl_hours(self) -> int:
        return int(os.getenv("TOKEN_TTL_HOURS", "24") or 24)

    @property
    def gemini_api_key(self) -> str:
        return os.getenv("GEMINI_API_KEY", "").strip()

    @property
    def gemini_model(self) -> str:
        return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    @property
    def ipfs_api_key(self) -> str:
        return os.getenv("IPFS_API_KEY", "").strip()

    @property
    def ipfs_api_url(self) -> str:
        return os.getenv("IPFS_API_URL", "https://api.pinata.cloud/pinning/pinFileToIPFS").strip()

    @property
    def ipfs_gateway(self) -> str:
        return os.getenv("IPFS_GATEWAY", "https://gateway.pinata.cloud/ipfs").rstrip("/")

    @property
    def demo_mode(self) -> bool:
        return _bool(os.getenv("DEMO_MODE"), True)

    @property
    def cors_origins(self) -> list[str]:
        raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        return [o.strip() for o in raw.split(",") if o.strip()]


settings = Settings()
