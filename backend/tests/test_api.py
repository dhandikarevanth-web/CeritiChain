"""API tests: auth, issuance, hashing, duplicate rejection, verification, revocation, QR, AI fallback."""
from fastapi.testclient import TestClient  # noqa: F401

from app.config import settings
from app.services.hashing import sha256_bytes
from tests.conftest import DEMO_PASSWORD, issue_payload, pdf_bytes


# --------------------------------------------------------------------- health / stats
def test_health_reports_configuration(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["chain"]["configured"] is False
    assert body["demo_mode"] is True
    assert body["ai_provider"] == "offline-guide"


def test_stats_include_seeded_demo_certificates(client):
    res = client.get("/api/stats")
    assert res.status_code == 200
    body = res.json()
    assert body["total_certificates"] >= 3
    assert body["revoked_certificates"] >= 1
    assert body["demo_certificates"] >= 3
    assert body["onchain_certificates"] == 0


# --------------------------------------------------------------------- auth
def test_login_demo_accounts(client):
    res = client.post("/api/auth/login", json={"email": "institution@demo.certichain", "password": DEMO_PASSWORD})
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["role"] == "institution"
    assert body["user"]["organization"] == "Northbridge University"
    assert body["token"]


def test_login_rejects_wrong_password(client):
    res = client.post("/api/auth/login", json={"email": "institution@demo.certichain", "password": "wrong"})
    assert res.status_code == 401


def test_demo_accounts_endpoint(client):
    res = client.get("/api/auth/demo-accounts")
    assert res.status_code == 200
    assert len(res.json()["accounts"]) == 4


def test_register_and_me(client):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "new.student@example.com",
            "password": "secret123",
            "name": "New Student",
            "role": "student",
            "student_ref": "STU-NEW-1",
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "new.student@example.com"

    again = client.post(
        "/api/auth/register",
        json={"email": "new.student@example.com", "password": "secret123", "name": "Dup", "role": "student"},
    )
    assert again.status_code == 409


def test_institution_registration_requires_organization(client):
    res = client.post(
        "/api/auth/register",
        json={"email": "orgless@example.com", "password": "secret123", "name": "Orgless", "role": "institution"},
    )
    assert res.status_code == 422


# --------------------------------------------------------------------- listing & access
def test_institution_sees_only_its_own_certificates(client, institution_headers):
    res = client.get("/api/certificates", headers=institution_headers)
    assert res.status_code == 200
    items = res.json()["items"]
    assert items and all(i["institution_name"] == "Northbridge University" for i in items)
    assert all(i["is_demo"] for i in items)


def test_student_sees_certificates_for_their_reference(client, student_headers):
    res = client.get("/api/certificates", headers=student_headers)
    assert res.status_code == 200
    items = res.json()["items"]
    assert items and all(i["student_ref"] == "STU-2026-014" for i in items)


def test_employer_sees_all_and_can_search(client, employer_headers):
    res = client.get("/api/certificates", headers=employer_headers)
    assert res.status_code == 200
    assert res.json()["total"] >= 3
    found = client.get("/api/certificates", params={"q": "Data Science"}, headers=employer_headers)
    assert found.status_code == 200
    assert found.json()["total"] >= 1
    revoked = client.get("/api/certificates", params={"status": "revoked"}, headers=employer_headers)
    assert all(i["status"] == "revoked" for i in revoked.json()["items"])


def test_listing_requires_auth(client):
    assert client.get("/api/certificates").status_code == 401


# --------------------------------------------------------------------- public verification (demo seeds)
def test_verify_valid_demo_record(client):
    res = client.get("/api/verify/CC-DEMO-0001")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "demo_verified"
    assert body["chain_mode"] == "demo"
    assert body["verified"] is False  # never claimed as on-chain verified
    assert body["certificate"]["institution_name"] == "Northbridge University"
    assert body["certificate"]["file_sha256"].startswith("0x")


def test_verify_revoked_demo_record(client):
    res = client.get("/api/verify/CC-DEMO-0002")
    assert res.status_code == 200
    assert res.json()["status"] == "demo_revoked"
    assert res.json()["certificate"]["revoke_reason"]


def test_verify_unknown_certificate_is_red(client):
    res = client.get("/api/verify/CC-DEMO-9999")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "not_found"
    assert body["verified"] is False
    assert body["certificate"] is None


def test_verify_upload_matches_fingerprint(client):
    pdf = pdf_bytes(cert_id="CC-DEMO-0001", holder="Aarav Sharma", course="B.Tech in Computer Science")
    # Fetch the stored demo PDF via the API to obtain the exact registered document.
    login = client.post(
        "/api/auth/login", json={"email": "employer@demo.certichain", "password": DEMO_PASSWORD}
    ).json()["token"]
    download = client.get("/api/certificates/CC-DEMO-0001/download", headers={"Authorization": f"Bearer {login}"})
    assert download.status_code == 200
    registered_pdf = download.content

    res = client.post("/api/verify/upload", files={"file": ("cert.pdf", registered_pdf, "application/pdf")})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "demo_verified"
    assert body["checked_hash"] == sha256_bytes(registered_pdf)
    assert body["checked_cert_id"] == "CC-DEMO-0001"

    tampered = client.post(
        "/api/verify/upload",
        data={"cert_id": "CC-DEMO-0001"},
        files={"file": ("tampered.pdf", pdf, "application/pdf")},
    )
    assert tampered.status_code == 200
    assert tampered.json()["status"] == "hash_mismatch"
    assert tampered.json()["verified"] is False


def test_verify_upload_rejects_non_pdf(client):
    res = client.post("/api/verify/upload", files={"file": ("notes.txt", b"hello world", "text/plain")})
    assert res.status_code == 400


# --------------------------------------------------------------------- issuance flow (demo mode)
def test_issue_certificate_computes_hash_and_demo_status(client, institution_headers):
    content = pdf_bytes("CC-TEST-ISSUE-1", "Issue Test")
    res = issue_payload(institution_headers, client, cert_id="CC-TEST-ISSUE-1", content=content)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["cert_id"].startswith("CC-")
    assert "-" in body["cert_id"]
    assert body["file_sha256"] == sha256_bytes(content)
    assert body["status"] == "issued"
    assert body["chain_mode"] == "demo"
    assert body["is_demo"] is True
    assert body["tx_hash"] is None  # demo records never pretend to have a transaction
    assert body["verify_url"].endswith(f"/verify?id={body['cert_id']}")
    assert body["metadata_uri"].startswith("certichain://")

    # The new record is immediately verifiable as a labelled demo record.
    check = client.get(f"/api/verify/{body['cert_id']}")
    assert check.json()["status"] == "demo_verified"


def test_duplicate_document_is_rejected(client, institution_headers):
    content = pdf_bytes("CC-TEST-DUP", "Duplicate Test")
    first = issue_payload(institution_headers, client, cert_id="CC-TEST-DUP", content=content)
    assert first.status_code == 201
    second = issue_payload(institution_headers, client, cert_id="CC-TEST-DUP-2", content=content)
    assert second.status_code == 409
    assert "already registered" in second.json()["detail"]


def test_unauthorized_role_cannot_issue(client, student_headers, employer_headers):
    content = pdf_bytes("CC-TEST-UNAUTH")
    assert issue_payload(student_headers, client, content=content).status_code == 403
    assert issue_payload(employer_headers, client, content=content).status_code == 403
    files = {"file": ("cert.pdf", content, "application/pdf")}
    data = {
        "student_name": "X Y",
        "student_ref": "STU-1",
        "course": "Course",
        "issue_date": "2026-01-15",
        "institution_name": "Fake University",
    }
    assert client.post("/api/certificates", data=data, files=files).status_code == 401


def test_issue_validation_errors(client, institution_headers):
    content = pdf_bytes("CC-TEST-VALIDATION")
    bad_date = issue_payload(institution_headers, client, content=content, data={"issue_date": "15-01-2026"})
    assert bad_date.status_code == 422
    future = issue_payload(institution_headers, client, content=content, data={"issue_date": "2099-01-01"})
    assert future.status_code == 422
    not_pdf = issue_payload(institution_headers, client, content=b"not a pdf")
    assert not_pdf.status_code == 400
    empty = issue_payload(institution_headers, client, content=b"")
    assert empty.status_code == 400


def test_issue_onchain_mode_requires_configured_chain(client, institution_headers):
    res = issue_payload(
        institution_headers, client, content=pdf_bytes("CC-TEST-ONCHAIN"), data={"registration_mode": "onchain"}
    )
    assert res.status_code == 503
    assert "not configured" in res.json()["detail"].lower()


def test_revoke_demo_certificate(client, institution_headers):
    created = issue_payload(institution_headers, client, content=pdf_bytes("CC-TEST-REVOKE"))
    cert_id = created.json()["cert_id"]
    res = client.post(
        f"/api/certificates/{cert_id}/revoke",
        json={"reason": "Issued in error"},
        headers=institution_headers,
    )
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "revoked"
    assert res.json()["revoke_reason"] == "Issued in error"

    check = client.get(f"/api/verify/{cert_id}")
    assert check.json()["status"] == "demo_revoked"

    again = client.post(
        f"/api/certificates/{cert_id}/revoke", json={"reason": "Again"}, headers=institution_headers
    )
    assert again.status_code == 409


def test_other_institution_cannot_revoke(client, techsphere_headers):
    res = client.post(
        "/api/certificates/CC-DEMO-0001/revoke", json={"reason": "Not mine"}, headers=techsphere_headers
    )
    assert res.status_code == 403


def test_confirm_requires_configured_chain(client, institution_headers):
    res = client.post(
        "/api/certificates/CC-DEMO-0001/confirm",
        json={"tx_hash": "0x" + "1" * 64},
        headers=institution_headers,
    )
    assert res.status_code == 503


# --------------------------------------------------------------------- download & QR
def test_download_permissions(client, institution_headers, student_headers, employer_headers):
    own = client.get("/api/certificates/CC-DEMO-0001/download", headers=student_headers)
    assert own.status_code == 200
    assert own.headers["content-type"] == "application/pdf"
    assert own.content.startswith(b"%PDF-")

    other_student = client.get("/api/certificates/CC-DEMO-0002/download", headers=student_headers)
    assert other_student.status_code == 403

    as_employer = client.get("/api/certificates/CC-DEMO-0002/download", headers=employer_headers)
    assert as_employer.status_code == 200

    assert client.get("/api/certificates/CC-DEMO-0001/download").status_code == 401


def test_qr_code_png_and_json(client):
    png = client.get("/api/certificates/CC-DEMO-0001/qr")
    assert png.status_code == 200
    assert png.headers["content-type"] == "image/png"
    assert png.content.startswith(b"\x89PNG")

    meta = client.get("/api/certificates/CC-DEMO-0001/qr", params={"format": "json"})
    assert meta.status_code == 200
    body = meta.json()
    assert body["verify_url"].endswith("/verify?id=CC-DEMO-0001")
    assert body["data_uri"].startswith("data:image/png;base64,")

    missing = client.get("/api/certificates/CC-DEMO-9999/qr")
    assert missing.status_code == 404


# --------------------------------------------------------------------- AI assistant
def test_ai_status_uses_offline_guide_without_key(client):
    res = client.get("/api/ai/status")
    assert res.status_code == 200
    assert res.json()["configured"] is False
    assert res.json()["provider"] == "offline-guide"


def test_ai_chat_fallback_explains_verification(client):
    res = client.post("/api/ai/chat", json={"message": "How does certificate verification work?"})
    assert res.status_code == 200
    body = res.json()
    assert body["source"] == "fallback"
    assert body["error"] is None
    assert "SHA-256" in body["reply"] or "Verify" in body["reply"]


def test_ai_chat_fallback_revocation(client):
    res = client.post("/api/ai/chat", json={"message": "What does the orange revoked result mean?"})
    assert res.status_code == 200
    assert "REVOKED" in res.json()["reply"]


def test_ai_chat_handles_history_and_empty_message(client):
    res = client.post(
        "/api/ai/chat",
        json={
            "message": "What does the green result mean?",
            "history": [{"role": "user", "content": "hello"}, {"role": "assistant", "content": "hi"}],
        },
    )
    assert res.status_code == 200
    assert res.json()["reply"]
    assert client.post("/api/ai/chat", json={"message": ""}).status_code == 422
