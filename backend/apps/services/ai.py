"""CertiChain AI assistant. Gemini through the backend when a key is configured,
otherwise a deterministic offline guide. The assistant never invents verification results."""
import httpx

from ..config import settings

SYSTEM_PROMPT = """You are CertiChain AI, the assistant inside CertiChain, a blockchain certificate management and verification platform.
You help students, institutions and employers understand: how certificate verification works, how to read a verification result (GREEN = verified and valid, RED = invalid or not found, ORANGE = revoked), what a blockchain transaction hash or confirmation means, how institutions issue certificates step by step, what SHA-256 hashing and tamper evidence mean, QR-code verification, MetaMask/network setup, and how to use the platform.
Rules you must always follow:
- You never verify a certificate yourself and never claim to have checked one. Blockchain verification is deterministic and happens only on the Verify page; if asked whether a specific certificate is valid, tell the user to run it on the Verify page (by certificate ID, PDF upload or QR scan) and offer to explain what the result means.
- Never invent transaction hashes, block numbers, certificate IDs, institutions or verification outcomes.
- If a question is outside the platform, say briefly that you focus on CertiChain and certificates.
- Keep answers concise and practical: short paragraphs or a short numbered list, at most about 180 words."""

FALLBACK_GUIDE: list[tuple[tuple[str, ...], str]] = [
    (
        ("verify", "verification", "how does it work", "how do i check", "authentic", "validate"),
        "Verification has three routes on the Verify page:\n1. Enter the certificate ID (for example CC-2026-AB12CD).\n2. Upload the certificate PDF - CertiChain computes its SHA-256 fingerprint and compares it with the fingerprint stored in the smart contract.\n3. Scan the QR code printed on the certificate.\nThe result is GREEN (verified and valid), ORANGE (revoked) or RED (invalid or not found). The check reads the blockchain directly - it is not decided by AI.",
    ),
    (
        ("green", "valid", "verified result", "what does verified mean", "result mean"),
        "GREEN - VERIFIED AND VALID means the certificate ID exists in the registry, the issuing wallet is an authorized institution, and the document fingerprint matches the on-chain SHA-256 hash. The result card also shows the issuer, issue date and blockchain transaction hash so anyone can audit it.",
    ),
    (
        ("red", "invalid", "not found", "fake", "tampered", "fraud", "mismatch"),
        "RED - INVALID OR NOT FOUND means either no certificate with that ID exists in the contract, or the uploaded PDF's SHA-256 hash does not match the registered fingerprint. A changed name, date or logo changes the hash completely, which is how tampering is detected. Ask the issuing institution to confirm before treating it as fraud.",
    ),
    (
        ("orange", "revoked", "revoke", "revocation", "cancelled", "canceled"),
        "ORANGE - REVOKED means the certificate was genuinely issued but the issuing institution (or the contract owner) later revoked it. Revocation is recorded on-chain and is permanent. A revoked certificate should not be accepted.",
    ),
    (
        ("hash", "sha", "sha-256", "fingerprint", "tamper"),
        "A SHA-256 hash is a 256-bit fingerprint of the PDF file. Change one character anywhere in the document and the hash changes completely. CertiChain stores only the hash on-chain - never the PDF or personal data - so the institution keeps privacy while anyone can prove the document is unchanged.",
    ),
    (
        ("issue", "issu", "mint", "create certificate", "register", "publish"),
        "To issue a certificate: sign in as an institution, open Issue Certificate, fill in the student name, student reference, course, issue date and upload the PDF. CertiChain hashes the PDF, generates a unique certificate ID, then your MetaMask wallet sends issueCertificate(certId, hash, metadataURI) to the contract. Once the transaction is confirmed, the certificate is active and a QR code is available.",
    ),
    (
        ("metamask", "wallet", "connect", "network", "chain", "gas", "provider"),
        "Connect MetaMask from the top bar. The institution wallet must be authorized by the contract owner (authorizeInstitution). Use the network shown in the network badge - local development is Hardhat on chain ID 31337; Sepolia is 11155111. If MetaMask is on the wrong network, CertiChain shows a switch-network prompt. If no wallet is available, the app falls back to clearly-labelled demo mode that never claims to be on-chain.",
    ),
    (
        ("transaction", "tx", "tx hash", "block", "pending", "confirm", "status"),
        "A transaction hash (0x + 64 hex characters) is the receipt of a blockchain write. While it is pending the certificate shows 'Confirming'; after the transaction is mined the backend reads the receipt and the contract record, checks they match, and marks the certificate active. You can open the transaction on a block explorer for the configured network.",
    ),
    (
        ("qr", "scan", "camera", "code"),
        "Every certificate has a QR code that links to the Verify page with the certificate ID pre-filled. On the Verify page choose Scan QR to use your camera (or upload a QR image) and the result appears automatically. The QR code carries only the certificate ID - no personal data.",
    ),
    (
        ("privacy", "personal", "data", "gdpr", "stored", "database", "on-chain data", "what is stored"),
        "On-chain, the contract stores only the certificate ID, the SHA-256 document hash, the issuer wallet address, timestamps, revocation state and an optional metadata URI. Student names, references and course details stay in the off-chain database; the PDF file is stored privately and served only to signed-in users. No private keys or personal data are ever written to the blockchain.",
    ),
    (
        ("ipfs", "decentral"),
        "When an IPFS provider is configured (for example Pinata), the certificate PDF is pinned to IPFS and its CID is saved as the on-chain metadata URI. If IPFS is not configured, CertiChain records a certichain:// reference instead and continues working normally.",
    ),
    (
        ("demo", "prototype", "without blockchain", "no blockchain"),
        "Demo mode exists so the platform can be demonstrated without a wallet or RPC connection. Demo records are always labelled 'DEMO' and verification results say they are off-chain - they are never presented as blockchain-issued certificates. Real on-chain operation is used whenever an RPC URL and contract address are configured and a connected MetaMask wallet signs the transaction.",
    ),
    (
        ("student", "holder"),
        "Students sign in with the student role, open the Student Dashboard and see every certificate issued to their student reference. From there they can view details, download the PDF, open the public verification link, show the QR code and check the live verification status.",
    ),
    (
        ("employer", "recruiter", "hr", "verify a candidate"),
        "Employers open the Verify page, upload the candidate's PDF or enter the certificate ID, and get an instant result from the blockchain record: status, issuing institution, course, issue date and transaction hash. No account is needed for a single check; signing in with the employer role keeps a history of checks and supports bulk uploads.",
    ),
]

DEFAULT_FALLBACK = (
    "I'm the offline CertiChain guide (no AI provider key is configured yet). I can explain:\n"
    "- how certificate verification works and what GREEN / RED / ORANGE results mean\n"
    "- SHA-256 hashing, QR codes and why the blockchain record is tamper-evident\n"
    "- how institutions issue and revoke certificates, and MetaMask setup\n"
    "- what data is stored on-chain versus off-chain\n"
    "Ask about any of these, or run a real check on the Verify page."
)


def fallback_reply(message: str) -> str:
    text = message.lower()
    best: tuple[int, str] | None = None
    for keywords, answer in FALLBACK_GUIDE:
        score = sum(1 for kw in keywords if kw in text)
        if score and (best is None or score > best[0]):
            best = (score, answer)
    return best[1] if best else DEFAULT_FALLBACK


def _gemini_call(message: str, history: list[dict]) -> str:
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    contents = [
        {"role": "user" if item["role"] == "user" else "model", "parts": [{"text": item["content"]}]}
        for item in history[-10:]
    ]
    contents.append({"role": "user", "parts": [{"text": message}]})
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 700, "topP": 0.9},
    }
    response = httpx.post(
        url,
        params={"key": settings.gemini_api_key},
        json=payload,
        headers={"Content-Type": "application/json"},
        timeout=30,
    )
    if response.status_code >= 400:
        detail = ""
        try:
            detail = response.json().get("error", {}).get("message", "")
        except Exception:  # noqa: BLE001
            detail = response.text[:160]
        raise RuntimeError(f"Gemini API error {response.status_code}: {detail[:200]}")
    data = response.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise RuntimeError("Gemini returned no candidates (the prompt may have been blocked)")
    parts = candidates[0].get("content", {}).get("parts", [])
    text = "\n".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise RuntimeError("Gemini returned an empty response")
    return text


def chat(message: str, history: list[dict]) -> dict:
    """Returns {reply, source, model, error}. Never raises."""
    if settings.gemini_api_key:
        try:
            reply = _gemini_call(message, history)
            return {"reply": reply, "source": "gemini", "model": settings.gemini_model, "error": None}
        except Exception as exc:  # noqa: BLE001
            return {
                "reply": fallback_reply(message),
                "source": "fallback",
                "model": None,
                "error": f"AI provider call failed, showing the offline guide instead: {str(exc)[:200]}",
            }
    return {"reply": fallback_reply(message), "source": "fallback", "model": None, "error": None}
