"""Test configuration: isolated SQLite database, temp upload dir, no external services."""
import os
import pathlib
import sys
import tempfile

TMP = pathlib.Path(tempfile.mkdtemp(prefix="certichain-test-"))
os.environ.update(
    {
        "DATABASE_URL": f"sqlite:///{TMP / 'test.db'}",
        "UPLOAD_DIR": str(TMP / "uploads"),
        "RPC_URL": "",
        "CONTRACT_ADDRESS": "",
        "CHAIN_ID": "",
        "DEMO_MODE": "true",
        "GEMINI_API_KEY": "",
        "IPFS_API_KEY": "",
        "SECRET_KEY": "test-secret-key",
        "FRONTEND_URL": "http://localhost:5173",
    }
)
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services.pdf_demo import demo_pdf  # noqa: E402
from app.utils.security import hash_password  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import User  # noqa: E402
from sqlalchemy import select  # noqa: E402

DEMO_PASSWORD = "demo1234"


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def _login(client, email, password=DEMO_PASSWORD):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["token"]


@pytest.fixture(scope="session")
def institution_headers(client):
    return {"Authorization": f"Bearer {_login(client, 'institution@demo.certichain')}"}


@pytest.fixture(scope="session")
def techsphere_headers(client):
    return {"Authorization": f"Bearer {_login(client, 'registrar@techsphere.demo')}"}


@pytest.fixture(scope="session")
def student_headers(client):
    return {"Authorization": f"Bearer {_login(client, 'student@demo.certichain')}"}


@pytest.fixture(scope="session")
def employer_headers(client):
    return {"Authorization": f"Bearer {_login(client, 'employer@demo.certichain')}"}


def pdf_bytes(cert_id="CC-TEST-1", holder="Test Student", course="Test Course"):
    return demo_pdf(holder=holder, course=course, institution="Northbridge University", issue_date="2026-01-15", cert_id=cert_id)


def issue_payload(headers, client, **overrides):
    cert_id = overrides.pop("cert_id", "CC-TEST-1")
    content = overrides.pop("content", pdf_bytes(cert_id))
    data = {
        "student_name": "Test Student",
        "student_ref": "STU-TEST-1",
        "course": "Introduction to Blockchain",
        "issue_date": "2026-01-15",
        "institution_name": "Northbridge University",
    }
    data.update(overrides.get("data", {}))
    files = {"file": ("certificate.pdf", content, "application/pdf")}
    return client.post("/api/certificates", data=data, files=files, headers=headers)
