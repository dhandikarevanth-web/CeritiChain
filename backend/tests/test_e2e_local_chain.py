"""End-to-end test against a LOCAL Hardhat node + deployed contract.

Skipped automatically unless the root .env points at a reachable local chain
(RPC_URL + CONTRACT_ADDRESS) and the Hardhat default issuer wallet is authorized.
Run manually:  (cd backend && .venv/bin/python -m pytest tests/test_e2e_local_chain.py -q)
"""
import json
import pathlib
import sys

import httpx
import pytest

ROOT = pathlib.Path(__file__).resolve().parents[2]
CONTRACT_JSON = ROOT / "backend" / "app" / "contracts" / "CertiChain.json"
API = "http://127.0.0.1:8000"

# Hardhat default account #1 - authorized as an issuer by scripts/deploy.js
ISSUER_PK = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"

pytestmark = pytest.mark.skipif(
    not (ROOT / ".env").exists(),
    reason="needs a deployed local chain configured in the root .env",
)


def _chain_ready():
    try:
        health = httpx.get(f"{API}/api/health", timeout=3).json()
        return bool(health.get("chain", {}).get("configured") and health.get("rpc_reachable"))
    except Exception:  # noqa: BLE001
        return False


def _w3():
    from eth_account import Account
    from web3 import Web3

    w3 = Web3(Web3.HTTPProvider("http://127.0.0.1:8545"))
    abi = json.loads(CONTRACT_JSON.read_text())["abi"]
    address = Web3.to_checksum_address(
        [l.split("=", 1)[1].strip() for l in (ROOT / ".env").read_text().splitlines() if l.startswith("CONTRACT_ADDRESS=")][0]
    )
    contract = w3.eth.contract(address=address, abi=abi)
    return w3, contract, Account.from_key(ISSUER_PK)


def _send(fn, w3, account):
    tx = fn.build_transaction(
        {
            "from": account.address,
            "nonce": w3.eth.get_transaction_count(account.address),
            "gas": 400_000,
            "gasPrice": w3.eth.gas_price,
        }
    )
    signed = account.sign_transaction(tx)
    tx_hash = w3.eth.send_raw_transaction(signed.raw_transaction)
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    assert receipt.status == 1
    hexed = tx_hash.hex()
    return hexed if hexed.startswith("0x") else "0x" + hexed


@pytest.mark.skipif(not _chain_ready(), reason="local chain or API not running")
def test_full_onchain_lifecycle(tmp_path):
    # 1. login as the demo institution (Northbridge University)
    login = httpx.post(f"{API}/api/auth/login", json={"email": "institution@demo.certichain", "password": "demo1234"})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['token']}"}

    # 2. upload a fresh PDF in on-chain mode -> pending
    from app.services.pdf_demo import demo_pdf  # noqa: E402

    import uuid

    run = uuid.uuid4().hex[:6].upper()
    pdf = demo_pdf(
        holder=f"E2E Student {run}",
        course=f"On-chain Verification {run}",
        institution="Northbridge University",
        issue_date="2026-02-01",
        cert_id=f"CC-E2E-{run}",
    )
    res = httpx.post(
        f"{API}/api/certificates",
        headers=headers,
        data={
            "student_name": f"E2E Student {run}",
            "student_ref": "STU-E2E",
            "course": f"On-chain Verification {run}",
            "issue_date": "2026-02-01",
            "institution_name": "Northbridge University",
            "registration_mode": "onchain",
        },
        files={"file": ("e2e.pdf", pdf, "application/pdf")},
        timeout=20,
    )
    assert res.status_code == 201, res.text
    cert = res.json()
    assert cert["status"] == "pending" and cert["chain_mode"] == "onchain"
    cert_id = cert["cert_id"]

    # pending record verifies as pending, never as verified
    pending = httpx.get(f"{API}/api/verify/{cert_id}").json()
    assert pending["status"] == "pending"

    # 3. institution wallet registers the fingerprint on-chain
    w3, contract, account = _w3()
    tx_hash = _send(contract.functions.issueCertificate(cert_id, cert["file_sha256"], cert["metadata_uri"]), w3, account)

    # 4. confirm -> issued on-chain
    confirm = httpx.post(f"{API}/api/certificates/{cert_id}/confirm", headers=headers, json={"tx_hash": tx_hash})
    assert confirm.status_code == 200, confirm.text
    confirmed = confirm.json()
    assert confirmed["status"] == "issued" and confirmed["tx_hash"] == tx_hash
    assert confirmed["issuer_address"].lower() == account.address.lower()

    # 5. verification is GREEN from the chain record
    verified = httpx.get(f"{API}/api/verify/{cert_id}").json()
    assert verified["status"] == "verified" and verified["verified"] is True
    assert verified["chain_mode"] == "onchain"
    assert verified["certificate"]["tx_hash"] == tx_hash, verified

    # 6. upload verification matches the stored hash
    upload = httpx.post(f"{API}/api/verify/upload", files={"file": ("e2e.pdf", pdf, "application/pdf")}).json()
    assert upload["status"] == "verified" and upload["checked_cert_id"] == cert_id

    # tampered document with the same ID is rejected
    tampered = httpx.post(
        f"{API}/api/verify/upload",
        data={"cert_id": cert_id},
        files={"file": ("tampered.pdf", pdf + b"\n% tampered", "application/pdf")},
    ).json()
    assert tampered["status"] == "hash_mismatch"

    # duplicate hash rejected before any chain write
    dup = httpx.post(
        f"{API}/api/certificates",
        headers=headers,
        data={
            "student_name": "Copy Cat",
            "student_ref": "STU-E2E",
            "course": "Duplicate",
            "issue_date": "2026-02-01",
            "registration_mode": "onchain",
        },
        files={"file": ("dup.pdf", pdf, "application/pdf")},
    )
    assert dup.status_code == 409

    # 7. unauthorized wallet cannot issue on-chain
    from eth_account import Account

    stranger = Account.from_key("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a")
    with pytest.raises(Exception):
        _send(contract.functions.issueCertificate("CC-ROGUE", b"\x11" * 32, ""), w3, stranger)

    # 8. revoke on-chain and confirm
    revoke_tx = _send(contract.functions.revokeCertificate(cert_id, "E2E revoke test"), w3, account)
    revoke = httpx.post(f"{API}/api/certificates/{cert_id}/revoke", headers=headers, json={"reason": "E2E revoke test", "tx_hash": revoke_tx})
    assert revoke.status_code == 200, revoke.text
    assert revoke.json()["status"] == "revoked"

    revoked = httpx.get(f"{API}/api/verify/{cert_id}").json()
    assert revoked["status"] == "revoked" and revoked["verified"] is False
    assert revoked["chain_mode"] == "onchain"

    # 9. an unregistered ID is RED
    missing = httpx.get(f"{API}/api/verify/CC-NOT-REGISTERED").json()
    assert missing["status"] == "not_found"
