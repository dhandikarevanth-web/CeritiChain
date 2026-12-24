CertiChain — Implemented Features & Known Limitations
Status at delivery. Line references are to this repository.

1. Requirement coverage
A. Landing page — done
Requirement	Where
Logo & navigation	components/Logo.jsx, components/PublicHeader.jsx
Hero with tagline, Get Started, Verify Certificate	pages/Landing.jsx
How It Works	4 steps, Landing.jsx (#how-it-works)
Platform features	6 cards (#features)
Blockchain security explanation	On-chain vs off-chain lists, hashing rationale (#security)
Statistics dashboard	Live from GET /api/stats: certificates, institutions, active, revoked, chain status
Footer with navigation	components/Footer.jsx
B. Authentication & roles — done (prototype authentication)
Institution / Student / Employer registration and login (POST /api/auth/register|login|me).
Signed session tokens (HMAC-SHA256, expiry), localStorage persistence, auto-refresh of user on load.
Role-specific dashboards and protected routes (components/ProtectedRoute.jsx).
Wallet connection (MetaMask) in the top bar and dashboards (context/WalletContext.jsx, components/WalletButton.jsx).
Clearly-labelled demo accounts with one-tap sign-in (pages/Login.jsx, GET /api/auth/demo-accounts).
Demo mode banner in the dashboard when no blockchain is configured.
C. Institution dashboard — done
Requirement	Where
Issue new certificate: student name, reference, course, institution, issue date, PDF	pages/institution/IssueCertificate.jsx, POST /api/certificates
SHA-256 hash of PDF	Browser preview (services/hash.js) and server recomputation (services/hashing.py)
Register hash through the smart contract	MetaMask → issueCertificate() (services/chain.js) + POST .../confirm
Unique certificate ID	utils/ids.py (CC-YYYY-XXXXXX, collision-checked)
QR code	pages/institution/IssueCertificate.jsx, CertificateDetailModal, GET /api/certificates/{id}/qr
View issued certificates	pages/institution/InstitutionCertificates.jsx with search, status and chain filters
Revoke certificates	Revoke dialog → revokeCertificate() + POST .../revoke (or demo-registry revoke)
Only authorized issuer wallets	Contract onlyAuthorized, frontend authorizedInstitutions pre-check, backend issuer-match check
Overview	pages/institution/InstitutionOverview.jsx (stats, recent, chain info, wallet status)
D. Student dashboard — done
Certificates linked by student reference (GET /api/certificates scoping).
Details modal, PDF download, QR modal, verify link, live verification status check (pages/student/StudentDashboard.jsx).
E. Public verification — done
Verify by certificate ID, PDF upload (hash), QR scan via camera or image upload (pages/Verify.jsx, components/QrScannerModal.jsx).
Results: GREEN (verified and valid) / ORANGE (revoked) / RED (invalid or not found); plus clearly-labelled demo and pending states.
Shows certificate ID, issuing institution, issue date, transaction hash, block number, fingerprint, status, revoke reason, checked-at time and reasons.
Demo records are explicitly labelled "not on-chain" and never reported as verified (verified: false).
Hash is always compared against the registry — metadata alone never yields a positive result.
F. Smart contract — done
blockchain/contracts/CertiChain.sol: authorization (owner), issuance, unique IDs, hash registration, verification views, revocation (issuer/owner), duplicate hash prevention, events.
Hardhat config, deploy script, ABI export, 21 automated tests, deployment instructions (docs/setup.md).
No PDFs or PII on-chain (7 scalar fields).
AI features — done
Separate CertiChain AI page (pages/Assistant.jsx).
Explains verification, results, hashing, issuance, revocation, transactions, data storage, privacy, QR, MetaMask, demo mode.
Gemini via backend (services/ai.py), key from env only; model configurable (GEMINI_MODEL).
Deterministic offline guide fallback when no key is configured; explicit error banner plus fallback when the provider call fails.
AI never decides verification and never fabricates transaction results.
Integrations — done
RPC provider (RPC_URL via web3.py), MetaMask, SQLite/PostgreSQL (DATABASE_URL), Gemini (GEMINI_API_KEY), optional IPFS/Pinata (IPFS_API_KEY), QR generation (qrcode) and scanning (html5-qrcode), Supabase aliases documented.
.env.example annotates every variable as public or secret.
All optional integrations degrade gracefully; no fabricated successes.
UI/UX — done
Deep navy/white/emerald theme, gradients, cards, soft shadows, rounded corners, Framer Motion animations, Inter/Plus Jakarta Sans/JetBrains Mono typography.
Responsive sidebar dashboard layout, mobile drawer, mobile table→card transformation (verified at 390 px: no horizontal overflow).
Search/filter, loading skeletons and spinners, toast notifications, empty states, error states, confirmation dialogs, step-by-step transaction status indicators.
Security — done
SHA-256 fingerprinting (browser + server), contract authorization, input validation (Pydantic + manual), PDF magic-byte and extension checks, 10 MB limit, env-based secret management, backend validation, duplicate detection, transaction error handling with friendly messages, privacy-aware storage.
No private keys in backend or frontend; deploy key only in Hardhat scripts.
Demo data — done
2 institutions (Northbridge University, TechSphere Institute), 4 demo accounts, 3 demo certificates (valid ×2, revoked ×1) plus CC-DEMO-9999 as a not-found example.
All labelled is_demo: true, chain_mode: "demo", with "DEMO" wording on generated PDFs and in the UI/verification output.
Testing — done
Contract: 21 tests. Backend: 30 API/unit tests + 1 on-chain lifecycle E2E (auto-skips without a chain).
Frontend production build passes; headless Chrome UI pass across verify (valid/revoked/not-found/upload), institution login, demo issuance, revoke dialog, student and employer dashboards, AI fallback, mobile width — zero console errors.
2. Known limitations
Area	Limitation	Impact / workaround
Authentication	Prototype HMAC tokens in localStorage; no OAuth/SSO, no refresh-token rotation, no password reset	Adequate for hackathon; production would use institutional SSO (SAML/OIDC)
Issuer wallet ↔ account link	The backend does not store which wallet belongs to which institution account; on-chain authorization is enforced by the contract, and the frontend pre-checks the connected wallet	A different authorized wallet could issue under another institution's name in the DB; production should bind users.wallet_address and check it server-side
Pending records	If the MetaMask transaction is rejected, the record stays pending (retriable from the UI)	No background cleanup job for abandoned pending records
Student matching	Students see certificates by exact student_ref; self-registration relies on entering the correct reference	Fine for a demo; production should verify student identity via institutional SSO
IPFS	Optional Pinata-compatible pinning; not verified against every provider; no unpin on revocation	Without a key, metadata_uri = certichain://<certId>
QR scanning	Camera requires browser permission and localhost/HTTPS; no camera → use "Upload QR image"	html5-qrcode is loaded lazily on modal open
PDF rendering	No in-app PDF viewer; users download the file	Deliberate for scope; could add react-pdf
Contract	Single non-upgradeable contract; no ERC-165/721 interoperability; revocation is permanent	By design for a hackathon; upgrade path would use a proxy or versioned registry
Rate limiting / abuse	No rate limits, CAPTCHAs or quotas on public endpoints	Add API gateway limits for production
File storage	Local filesystem directory (UPLOAD_DIR); single-instance assumption	Swap for object storage for horizontal scaling
Database migrations	Tables are created with Base.metadata.create_all; no Alembic migrations	Acceptable for prototype
E2E friction	On local Hardhat, block/transaction confirmations are instant; on Sepolia expect 15–60 s waits — the UI shows "Confirming" state	pending → issued transition covers this
Explorer links	Only networks listed in frontend/src/utils/chainMeta.js get explorer links; Hardhat has none	Extend the map or set VITE_EXPLORER_URL
AI cost/limits	Gemini free-tier quotas can fail; the UI shows the provider error and falls back to the offline guide	Configure a paid key or keep the offline guide
3. Road map (next steps)
Institutional SSO (OIDC/SAML) and server-side wallet ↔ institution binding.
Batch issuance from a CSV/Excel roster and bulk revocation.
W3C Verifiable Credentials export (JSON-LD) alongside the PDF.
Upgradeable registry (UUPS proxy) and multi-tenant institution grouping.
Employer API keys and a public "verify" badge widget.
Student wallet claims (students holding their own verifiable credential).
Gas sponsorship (meta-transactions) on an L2, plus a background job for stale pending records.
Alembic migrations, rate limiting, structured audit logs, deployment IaC.