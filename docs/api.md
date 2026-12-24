CertiChain — API Reference
Base URL (local): http://localhost:8000 Interactive docs: http://localhost:8000/docs (Swagger UI) · http://localhost:8000/redoc All bodies are JSON unless noted. Timestamps are UTC ISO-8601.

Authentication: Authorization: Bearer <token> where the token comes from /api/auth/login or /api/auth/register (HMAC-SHA256 signed, expires after TOKEN_TTL_HOURS, default 24 h).

1. Health & statistics
GET /api/health
Copy{
  "status": "ok",
  "version": "1.0.0",
  "database": "connected",
  "chain": {
    "configured": true,
    "chain_id": 31337,
    "contract_address": "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
    "block_number": 7
  },
  "rpc_reachable": true,
  "ai_configured": false,
  "ai_provider": "offline-guide",
  "ai_model": null,
  "ipfs_configured": false,
  "demo_mode": true,
  "max_upload_mb": 10
}
chain.configured is true only when both RPC_URL and CONTRACT_ADDRESS are set. rpc_reachable is null when no chain is configured.

GET /api/stats
Copy{
  "total_certificates": 3,
  "active_certificates": 2,
  "revoked_certificates": 1,
  "pending_certificates": 0,
  "institutions": 2,
  "onchain_certificates": 0,
  "demo_certificates": 3,
  "chain_block_number": 7,
  "chain_configured": true
}
2. Authentication
POST /api/auth/register
Request:

Copy{
  "email": "registrar@university.edu",
  "password": "at-least-6-chars",
  "name": "Dr. Ananya Rao",
  "role": "institution",
  "organization": "Northbridge University",
  "student_ref": null
}
role: institution | student | employer
organization is required for institution (422 otherwise).
student_ref links a student account to certificates (e.g. STU-2026-014).
Response 201:

Copy{
  "token": "eyJzdWIiOjUsImVtYWlsIjoi...c2lnbmF0dXJl",
  "user": {
    "id": 5, "email": "registrar@university.edu", "name": "Dr. Ananya Rao",
    "role": "institution", "organization": "Northbridge University",
    "student_ref": null, "wallet_address": null, "is_demo": false
  }
}
Errors: 409 email already exists · 422 invalid email / missing organization.

POST /api/auth/login
Request: { "email": "institution@demo.certichain", "password": "demo1234" } Response 200: same shape as register. 401 on wrong credentials.

GET /api/auth/me (Bearer)
Response 200: the user object.

GET /api/auth/demo-accounts
Copy{
  "demo_mode": true,
  "password": "demo1234",
  "accounts": [
    {"role": "institution", "email": "institution@demo.certichain", "name": "Dr. Ananya Rao", "organization": "Northbridge University", "student_ref": null},
    {"role": "institution", "email": "registrar@techsphere.demo", "name": "Rahul Menon", "organization": "TechSphere Institute", "student_ref": null},
    {"role": "student", "email": "student@demo.certichain", "name": "Aarav Sharma", "organization": null, "student_ref": "STU-2026-014"},
    {"role": "employer", "email": "employer@demo.certichain", "name": "Priya Nair", "organization": "Helix Labs", "student_ref": null}
  ]
}
Returns {"demo_mode": false, "accounts": []} when DEMO_MODE=false.

3. Certificates
The certificate object returned by the API (role-scoped fields shown; student_ref is included for authenticated users):

Copy{
  "cert_id": "CC-2026-M8Q3DG",
  "student_name": "UI Test Student",
  "student_ref": "STU-UI-1",
  "course": "UI Verification Course",
  "institution_name": "Northbridge University",
  "issue_date": "2026-12-24",
  "description": null,
  "status": "issued",
  "chain_mode": "onchain",
  "is_demo": false,
  "file_sha256": "0x7f3a...",
  "file_size": 1722,
  "file_name": "certificate.pdf",
  "issuer_address": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  "tx_hash": "0x14601bfc...",
  "block_number": 12,
  "revoke_tx_hash": null,
  "revoke_reason": null,
  "revoked_at": null,
  "created_at": "2026-12-24T08:12:03.123456+00:00",
  "ipfs_cid": null,
  "metadata_uri": "certichain://CC-2026-M8Q3DG",
  "verify_url": "http://localhost:5173/verify?id=CC-2026-M8Q3DG"
}
POST /api/certificates — issue (role: institution)
multipart/form-data:

Field	Required	Notes
file	yes	PDF, %PDF- magic bytes, ≤ MAX_UPLOAD_MB (10 MB)
student_name	yes	2–160 chars
student_ref	yes	2–80 chars; non-sensitive reference
course	yes	2–200 chars
issue_date	yes	YYYY-MM-DD, not in the future
institution_name	no	defaults to the signed-in institution's organization
description	no	≤ 500 chars
registration_mode	no	auto (default) · onchain · demo
Server behaviour:

Validates fields and file.
Computes SHA-256 of the uploaded bytes (file_sha256). 409 if that exact document is already registered.
Generates a unique certificate ID (CC-<year>-<6 chars>).
Stores the PDF under a server-generated name.
Optionally pins to IPFS → metadata_uri = "ipfs://<cid>" (otherwise certichain://<certId>).
registration_mode=onchain (or auto with a configured chain) → status: "pending", chain_mode: "onchain"; demo (or auto without a chain) → status: "issued", chain_mode: "demo", is_demo: true.
Response 201: certificate object (as above; for on-chain mode status = "pending").

Errors: 400 non-PDF / empty file · 409 duplicate document · 413 file too large · 422 validation · 503 on-chain requested but chain not configured · 403 role is not institution · 401 missing token.

GET /api/certificates — list (any authenticated user)
Query: q (search cert ID, holder, reference, course, institution), status (issued | revoked | pending | all), chain_mode (onchain | demo | all), limit (1–500, default 100), offset.

Scoping: institution → only its own institution_name; student → only certificates whose student_ref matches the account (empty if none); employer → all certificates.

Response: { "items": [certificate, ...], "total": 12 }

GET /api/certificates/{certId} (authenticated, scoped)
Returns one certificate. 404 unknown · 403 outside the user's scope.

GET /api/certificates/{certId}/download (authenticated, scoped)
Returns the PDF (Content-Type: application/pdf). Same scoping rules; 404 if the stored file is missing.

POST /api/certificates/{certId}/confirm — confirm on-chain registration (institution)
Request: { "tx_hash": "0x<64 hex>", "issuer_address": "0x<optional>" }

The backend independently checks:

transaction receipt exists, status == 1, and to equals the configured contract;
the contract record for cert_id exists;
on-chain certHash equals the stored file_sha256;
receipt.from equals the on-chain issuer.
On success: status = issued, chain_mode = onchain, tx_hash, block_number, issuer_address saved. Response 200 certificate object. Errors: 400 tx missing/failed/not for this contract/hash mismatch/issuer mismatch · 403 certificate belongs to another institution · 502 RPC unreachable · 503 chain not configured.

POST /api/certificates/{certId}/revoke (institution)
Request: { "reason": "Issued in error", "tx_hash": "0x<64 hex, required for on-chain records>" }

On-chain record: tx_hash is required. The backend verifies the receipt succeeded and the contract record shows revoked == true, then stores revoke_tx_hash.
Demo record: no tx hash needed (demo registry only).
409 if already revoked · 403 other institution · 404 unknown.
Response 200: certificate with status: "revoked", revoke_reason, revoked_at.

GET /api/certificates/{certId}/qr
Default: PNG image (Content-Type: image/png), content = <FRONTEND_URL>/verify?id=<certId>.
?format=json:
Copy{
  "cert_id": "CC-DEMO-0001",
  "verify_url": "http://localhost:5173/verify?id=CC-DEMO-0001",
  "data_uri": "data:image/png;base64,..."
}
404 for unknown certificate.

4. Verification (public, no authentication)
GET /api/verify/{certId}
Copy{
  "status": "verified",
  "verified": true,
  "chain_mode": "onchain",
  "headline": "VERIFIED AND VALID",
  "message": "The certificate is registered and active in the blockchain registry, and its document fingerprint matches the on-chain SHA-256 hash.",
  "certificate": {
    "cert_id": "CC-2026-M8Q3DG",
    "student_name": "UI Test Student",
    "course": "UI Verification Course",
    "institution_name": "Northbridge University",
    "issue_date": "2026-12-24",
    "status": "issued",
    "issuer_address": "0x7099...79C8",
    "tx_hash": "0x14601...",
    "block_number": 12,
    "file_sha256": "0x7f3a...",
    "revoked_at": null,
    "revoke_reason": null,
    "metadata_uri": "certichain://CC-2026-M8Q3DG"
  },
  "reasons": ["The certificate ID and SHA-256 fingerprint match the on-chain record."],
  "checked_hash": null,
  "checked_cert_id": "CC-2026-M8Q3DG",
  "chain": {"configured": true, "chain_id": 31337, "contract_address": "0x9fE4...", "block_number": 7},
  "checked_at": "2026-12-24T08:20:01.123456+00:00"
}
status values:

status	UI colour	verified	Meaning
verified	GREEN	true	On-chain record exists, active, hash matches
revoked	ORANGE	false	On-chain record revoked
not_found	RED	false	No matching record
hash_mismatch	RED	false	Uploaded document differs from the registered hash
pending	amber	false	Saved, awaiting blockchain confirmation
demo_verified	GREEN + demo banner	false	Labelled demo record, off-chain
demo_revoked	ORANGE + demo banner	false	Labelled demo record, revoked
chain_unavailable	grey	false	RPC configured but unreachable
POST /api/verify/upload
multipart/form-data: file (PDF, required), cert_id (optional).

Without cert_id: the server hashes the PDF and looks the fingerprint up on-chain (getCertificateIdByHash) or in the demo registry.
With cert_id: the uploaded hash is compared with that certificate's stored hash → mismatch returns hash_mismatch.
Response: same shape as above, with checked_hash set to the uploaded document's fingerprint.

Errors: 400 not a PDF / empty · 413 too large.

5. CertiChain AI
GET /api/ai/status
Copy{ "configured": true, "provider": "gemini", "model": "gemini-2.5-flash" }
or { "configured": false, "provider": "offline-guide", "model": null }.

POST /api/ai/chat
Request:

Copy{
  "message": "What does the green verification result mean?",
  "history": [
    {"role": "user", "content": "Hi"},
    {"role": "assistant", "content": "Hello, I'm CertiChain AI..."}
  ]
}
history is optional, max 20 entries (the last 10 are forwarded). message 1–4000 chars.

Response 200:

Copy{
  "reply": "GREEN - VERIFIED AND VALID means ...",
  "source": "gemini",
  "model": "gemini-2.5-flash",
  "error": null
}
source: "fallback" → no API key configured or the provider call failed. On provider failure error contains a human-readable explanation (e.g. "AI provider call failed, showing the offline guide instead: Gemini API error 429: ..."), and reply is the offline answer.
The assistant never verifies certificates and never returns transaction data. Verification is only available from /api/verify/*.
6. Error format
FastAPI validation errors (422):

Copy{"detail": [{"type": "string_pattern_mismatch", "loc": ["body", "tx_hash"], "msg": "String should match pattern '^0x[0-9a-fA-F]{64}$'", "input": "14601b..."}]}
All other errors:

Copy{"detail": "Human-readable message"}
Common status codes: 400 bad input · 401 missing/invalid token · 403 wrong role or outside scope · 404 not found · 409 conflict (duplicate / already revoked) · 413 file too large · 422 validation · 502 RPC/provider error · 503 blockchain not configured.

7. Quick cURL examples
Copy# health
curl http://localhost:8000/api/health

# login (demo institution)
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"institution@demo.certichain","password":"demo1234"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

# list certificates
curl -s "http://localhost:8000/api/certificates?status=revoked" -H "Authorization: Bearer $TOKEN"

# issue a demo certificate
curl -s -X POST http://localhost:8000/api/certificates \
  -H "Authorization: Bearer $TOKEN" \
  -F file=@my-certificate.pdf \
  -F student_name="Aarav Sharma" \
  -F student_ref="STU-2026-014" \
  -F course="B.Tech in Computer Science" \
  -F issue_date=2026-05-20 \
  -F registration_mode=demo

# public verification
curl -s http://localhost:8000/api/verify/CC-DEMO-0001
curl -s -X POST http://localhost:8000/api/verify/upload -F file=@my-certificate.pdf

# ask the AI assistant
curl -s -X POST http://localhost:8000/api/ai/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"How do I issue a certificate?"}'