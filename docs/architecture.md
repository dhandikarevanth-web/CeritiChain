CertiChain — System Architecture
Trust Every Certificate. Verify Every Achievement.

CertiChain is a three-tier application:

Browser — React single-page app (Vite, Tailwind, Framer Motion, Lucide, React Router, ethers.js). Handles UI, wallet signing and a preview SHA-256 hash.
Backend — Python FastAPI. Owns off-chain metadata (SQLite / PostgreSQL), PDF files, deterministic verification via read-only JSON-RPC (web3.py), QR generation, optional IPFS pinning and the CertiChain AI proxy.
Blockchain — one Solidity contract (CertiChain.sol, pragma ^0.8.24, OpenZeppelin Ownable) deployed to any Ethereum-compatible network (Hardhat 31337 locally, Sepolia 11155111, etc.).
CertiChain architecture

A Mermaid version of the same view (renders inline on GitHub):

Backend · FastAPI

Browser · React + Vite + Tailwind

issueCertificate / revokeCertificate

eth_call

Landing · Verify · Dashboards · CertiChain AI

MetaMask + ethers.js v6

WebCrypto SHA-256

REST API /api/*

Deterministic verification

CertiChain AI proxy

QR generator

SQLite / PostgreSQL

Private PDF storage

CertiChain.sol

IPFS / Pinata (optional)

Gemini API (optional)

Copy
1. Separation of concerns
Concern	Where it lives	Why
Proof of authenticity	Smart contract (on-chain)	Public, immutable, tamper-evident
Personal / descriptive metadata	Backend database	Private, editable, privacy-aware
Certificate document	Backend private storage (optional IPFS CID on-chain)	Too large and private for a chain
Document fingerprint	Computed in browser and server, stored on-chain	Any single byte change changes the hash
Transaction signing	User's MetaMask wallet	No private keys ever reach backend or browser code
Verification decision	Backend, deterministic eth_call	AI can never declare a certificate valid
2. On-chain data model (CertiChain.sol)
Copystruct Certificate {
    string  certId;        // e.g. "CC-2026-8F3K2Q"
    bytes32 certHash;      // SHA-256 fingerprint of the PDF bytes
    address issuer;        // institution wallet that registered it
    uint64  issuedAt;      // block timestamp
    bool    revoked;
    uint64  revokedAt;
    string  metadataURI;   // "ipfs://<cid>" or "certichain://<certId>"
}
State:

Mapping	Purpose
_certificates[string => Certificate]	Primary registry
_hashToCertId[bytes32 => string]	Reverse lookup by fingerprint; enforces duplicate-hash prevention
authorizedInstitutions[address => bool]	Issuer allow-list (managed by owner)
institutionNames[address => string]	Display name of each institution
_certIds[], totalCertificates	Enumerable registry and stats
Privacy by design: the struct has no student name, no email, no student reference, no PDF bytes. Personal data stays in the backend database and the PDF stays in private storage.

Functions
Function	Access	Behaviour
authorizeInstitution(address, string name)	owner	Adds an issuer; reverts on zero address or duplicate
deauthorizeInstitution(address)	owner	Removes an issuer
issueCertificate(string certId, bytes32 certHash, string metadataURI)	authorized institution	Rejects empty ID, zero hash, duplicate ID, duplicate hash (DuplicateHash)
revokeCertificate(string certId, string reason)	issuer of the certificate or owner	Permanent; rejects unknown or already-revoked certificates
getCertificate(string certId)	anyone (view)	Full struct; reverts if unknown
certificateExists(string certId)	anyone (view)	Non-reverting existence check
getCertificateIdByHash(bytes32)	anyone (view)	Reverse lookup for upload verification
isHashValid(bytes32)	anyone (view)	Returns (valid, certId, revoked) in one call
listCertificateIds(offset, limit)	anyone (view)	Pagination for dashboards
hashOf(string certId)	anyone (view)	Fingerprint convenience getter
Events
InstitutionAuthorized(address indexed institution, string name)
InstitutionDeauthorized(address indexed institution)
CertificateIssued(string certId, bytes32 indexed certHash, address indexed issuer, uint64 issuedAt, string metadataURI)
CertificateRevoked(string certId, bytes32 indexed certHash, address indexed revokedBy, string reason, uint64 revokedAt)
Security practices applied
Solidity ^0.8.24 — built-in overflow checks.
OpenZeppelin Ownable (v5) for contract ownership; custom errors instead of revert strings for cheaper, clearer failures.
Checks–effects order in issueCertificate / revokeCertificate (state written before events; no external calls).
Duplicate prevention on both certificate ID and document hash.
Revocation limited to the issuing institution or the contract owner; other institutions cannot revoke.
onlyAuthorized guard on issuance; authorizeInstitution / deauthorizeInstitution are onlyOwner.
No selfdestruct, no delegatecall, no unbounded loops in state-changing functions (only a bounded pagination loop in a view).
The deployer is automatically the first authorized institution so a local demo works out of the box.
3. Off-chain data model (SQLAlchemy)
users
Column	Notes
id, email (unique), password_hash (PBKDF2-SHA256, 120k rounds, per-user salt)	account
name, role (institution / student / employer), organization, student_ref, wallet_address	profile
is_demo, created_at	demo flag for seeded accounts
certificates
Column	Notes
cert_id (unique), student_name, student_ref, course, institution_name, issue_date (YYYY-MM-DD), description	descriptive metadata (never on-chain)
file_name (display), stored_name (server-generated), file_size	private file reference
file_sha256 (unique, 0x + 64 hex)	document fingerprint, also the on-chain hash
status — pending | issued | revoked	lifecycle
chain_mode — onchain | demo	distinguishes real chain records from labelled demo records
is_demo (bool)	explicit demo flag for the UI
tx_hash, block_number, issuer_address, revoke_tx_hash, revoked_at, revoke_reason	transaction evidence
ipfs_cid, metadata_uri	ipfs://<cid> when pinned, else certichain://<certId>
created_at	timestamp
Uniqueness on cert_id and file_sha256 gives database-level duplicate protection on top of the contract checks.

4. Key flows
4.1 Issuance (on-chain mode)
CertiChain.sol
MetaMask
Database / storage
FastAPI
React app
CertiChain.sol
MetaMask
Database / storage
FastAPI
React app
Institution user
Fill form + drop certificate PDF
SHA-256 of PDF (WebCrypto preview)
POST /api/certificates (multipart, registration_mode=onchain)
Validate %PDF-, size ≤ 10 MB, date, fields
Recompute SHA-256 from uploaded bytes
Reject duplicate hash (409) else store pending record + PDF
201 { cert_id, file_sha256, status: "pending", metadata_uri }
issueCertificate(certId, certHash, metadataURI)
Signed transaction (only succeeds if authorizedInstitutions[sender])
CertificateIssued event, tx hash
POST /api/certificates/{certId}/confirm { tx_hash }
eth_getTransactionReceipt + getCertificate(certId)
receipt.status == 1, tx.to == contract, hash matches, issuer matches sender
status = issued, tx_hash, block_number, issuer_address
200 certificate (active, on-chain)
Institution user
Copy
The frontend pre-checks authorizedInstitutions(wallet) before sending the transaction, and the contract enforces the same rule — so an unauthorized wallet cannot create a record even if the UI check is bypassed.

4.2 Issuance (demo mode)
When no chain is configured (or the user chooses "Demo record"), POST /api/certificates creates the record immediately with chain_mode = "demo", is_demo = true, status = issued, tx_hash = NULL. The UI shows a violet "Demo mode" banner and verification labels the record not on-chain.

4.3 Verification
Syntax error in text
mermaid version 11.12.0
Copy
Decision table (status values returned by the API):

status	Colour	Meaning	verified
verified	GREEN	On-chain record exists, not revoked, hash matches	true
revoked	ORANGE	On-chain record exists but is revoked	false
not_found	RED	No matching certificate ID or fingerprint	false
hash_mismatch	RED	Uploaded PDF's hash ≠ registered hash (tampered / wrong document)	false
pending	amber	Record saved, transaction not yet confirmed	false
demo_verified	GREEN + demo banner	Clearly-labelled demo record in the off-chain registry	false
demo_revoked	ORANGE + demo banner	Demo record marked revoked	false
chain_unavailable	grey	RPC configured but unreachable	false
verified is true only for a genuine on-chain, non-revoked, hash-matching certificate. Demo results always set verified: false and carry the text "not on-chain".

4.4 Revocation
On-chain record: the institution wallet calls revokeCertificate(certId, reason); the frontend then sends the tx hash to POST /api/certificates/{certId}/revoke. The backend re-reads the receipt (status == 1) and the contract record (revoked == true) before updating the database. Without a verified tx hash the API refuses (400) to revoke an on-chain certificate.
Demo record: revocation is recorded only in the demo registry; the row stays chain_mode = "demo" and verification reports demo_revoked.
4.5 CertiChain AI
POST /api/ai/chat → backend calls Gemini generateContent with a strict system prompt ("never verify a certificate, never invent hashes or results, direct verification questions to the Verify page"). If no GEMINI_API_KEY is set, or the provider call fails, a deterministic keyword-based offline guide answers and the response says source: "fallback" (with error populated on provider failure). The key never leaves the server.

5. Security model
Threat	Mitigation
Forged certificate PDF	SHA-256 fingerprint must equal on-chain hash; any byte change → hash_mismatch
Unauthorized issuance	onlyAuthorized in contract; frontend pre-check; backend confirms the issuer address from the tx receipt equals the on-chain issuer
Duplicate certificate	Unique cert_id in contract and DB; unique file_sha256 in contract and DB (409 response)
Certificate swapping	Upload verification supports optional cert_id; hash comparison is per certificate. Upload without ID resolves by hash lookup, so a document can only match its own record
Forged "verified" status	Verification is computed server-side from chain reads; demo records return verified: false and are labelled; AI cannot mark anything verified
Private key exposure	No private keys in backend/DB/env for runtime; MetaMask signs; DEPLOYER_PRIVATE_KEY is only for Hardhat deploy scripts and never VITE_-prefixed
Malicious upload	%PDF- magic bytes check, .pdf extension check, 10 MB limit, server-generated stored filenames (no path traversal), downloads access-controlled by role/ownership
SQL injection	SQLAlchemy ORM parameterised queries
Session forgery	HMAC-SHA256 signed tokens (SECRET_KEY), expiry (TOKEN_TTL_HOURS), PBKDF2 password hashing
Personal data exposure	Only certId, certHash, issuer, timestamps, revoked, metadataURI on-chain
RPC outage	chain_unavailable result; no fabricated success; demo mode only for explicitly demo records
AI hallucination of results	System prompt forbids; AI has no access to verification; results page reads the API directly
6. Component responsibilities
Frontend (frontend/src)
pages/Landing.jsx — hero, live stats (/api/stats), how-it-works, features, on-chain vs off-chain, roles, CTA.
pages/Verify.jsx — three tabs (ID / PDF upload / QR scan), result card, demo examples, colour legend. Reads ?id= and verifies automatically (used by QR links).
pages/Login.jsx, pages/Register.jsx — role selection, demo accounts one-tap login.
pages/Assistant.jsx — CertiChain AI chat with suggestion chips, source badges, error banners.
pages/institution/* — overview with stats and connection status; issue form with step tracker (hashing → uploading → registering → confirming); certificate table with search/filter, revoke confirmation, pending-registration retry.
pages/student/StudentDashboard.jsx — certificate cards, detail modal, PDF download, QR modal, live status check.
pages/employer/EmployerDashboard.jsx — verify by ID, bulk PDF verification, recent checks history (localStorage).
services/api.js — fetch wrapper, token handling, typed errors.
services/chain.js — ethers v6 wallet + contract helpers, friendly contract-error messages.
services/hash.js — WebCrypto SHA-256.
context/AuthContext.jsx, WalletContext.jsx, ToastContext.jsx — session, wallet events (accountsChanged, chainChanged), toasts.
components/* — shared UI: VerifyResultCard (green/orange/red + demo banner), CertificateTable, CertificateDetailModal, QrCodePanel, QrScannerModal, StatusBadge, ConfirmDialog, Modal, WalletButton, ProtectedRoute, etc.
Backend (backend/app)
routes/auth.py — register / login / me / demo-accounts.
routes/certificates.py — issuance (multipart), listing with role scoping and search, download, confirm, revoke, QR.
routes/verify.py — GET /api/verify/{cert_id}, POST /api/verify/upload.
routes/ai.py — status + chat.
routes/health.py — health + stats.
services/verification.py — the single deterministic verification routine.
services/blockchain.py — read-only web3.py contract access with ChainUnavailable handling.
services/ai.py — Gemini call + offline guide + safety prompt.
services/qr.py, services/ipfs.py, services/hashing.py, services/seed.py, services/pdf_demo.py.
utils/security.py — PBKDF2 hashing, HMAC tokens, FastAPI dependencies (get_current_user, require_role).
utils/files.py — PDF validation, safe names.
Smart contracts (blockchain/)
contracts/CertiChain.sol — the registry (see §2).
scripts/deploy.js — deploys, optionally authorizes extra issuers, writes deployments/<network>.json, updates .env / frontend/.env.local.
scripts/exportAbi.js — copies ABI into frontend/src/contracts/CertiChain.json and backend/app/contracts/CertiChain.json.
test/CertiChain.test.js — 21 Hardhat/Chai tests.
7. Deployment topology
Component	Local development	Production-style
Frontend	vite dev on :5173 (proxy /api → :8000)	vite build → static hosting, VITE_API_URL points to API
Backend	uvicorn on :8000	Any ASGI host; set DATABASE_URL to PostgreSQL, CORS_ORIGINS to the frontend origin, strong SECRET_KEY
Chain	Hardhat node :8545 (chain 31337)	Sepolia (11155111) or any EVM chain; deploy with --network sepolia
Database	SQLite file in backend/data/	PostgreSQL
Files	backend/storage/certificates/	Persistent volume or object storage
IPFS	off (fallback certichain://)	Pinata JWT (IPFS_API_KEY)
AI	offline guide	GEMINI_API_KEY
8. Design decisions and trade-offs
Single contract rather than a registry + factory: simplest audit surface for a hackathon; institution allow-list lives in the same contract. Trade-off: no upgradeability.
Pending → confirmed lifecycle ensures the database never marks a certificate active until the receipt and on-chain record have been verified — this is what prevents "fake success" even if the frontend is tampered with.
Backend never signs transactions — the institution's wallet is the only writer, keeping the "authorized issuer" rule meaningful.
Demo records are a first-class chain_mode, not fake transactions: verification output always states they are off-chain and returns verified: false.
metadataURI points to IPFS when pinning is configured, otherwise to certichain://<certId> — the contract works either way.
SQLite by default for zero-setup local runs; the same SQLAlchemy models work with PostgreSQL.