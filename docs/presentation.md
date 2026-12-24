CertiChain — Hackathon Presentation Outline
Pitch in one line: CertiChain turns every certificate into a tamper-evident blockchain record — institutions issue and revoke, anyone verifies in seconds with a SHA-256 fingerprint, QR code or PDF upload.

Format assumed: 5-minute pitch + demo, 8 slides. Adjust slide count if you have 3 or 10 minutes.

Slide 1 — Title (15 s)
CertiChain — Trust Every Certificate. Verify Every Achievement.
Subtitle: Blockchain certificate verification for universities and employers.
Team names · university · date.
Visual: product wordmark + a certificate card with a green "VERIFIED AND VALID" badge.
Say: "Every year thousands of certificates are issued, lost, edited or forged. We built CertiChain to make verification instant and trust automatic."

Slide 2 — Problem (35 s)
Certificates are paper/PDF: easy to edit, hard to verify.
Employers call or email registrars; responses take days.
Fake certificates damage institutions and real graduates.
Existing digital certificates rely on a single provider's database — trust is centralized.
Visual: "PDF edited" before/after, or three bullets with icons.

Say: "The core problem is not issuing documents — it's proving one is genuine years later, from anywhere."

Slide 3 — Solution (35 s)
Institutions register a SHA-256 fingerprint of each certificate in a smart contract.
Students keep the PDF and a QR code; employers verify by ID, upload or scan.
Institutions can revoke on-chain — permanently and publicly.
Private by design: only the hash goes on-chain; names and PDFs stay in a private database.
Visual: 4-step flow: Authorized institution → Fingerprint (SHA-256) → On-chain record → Instant verification.

Say: "We don't put certificates on the blockchain. We put their fingerprints there — that's what makes it both cheap and private."

Slide 4 — Why blockchain (35 s)
Immutable + public: nobody can silently alter a record or backdate a revocation.
Authorized issuers only: authorizedInstitutions[wallet] is checked on every write.
Duplicate-proof: contract rejects duplicate IDs and duplicate document hashes.
Transparent: CertificateIssued / CertificateRevoked events anyone can audit.
Deterministic verification: result is read from the chain, never guessed.
Visual: on-chain vs off-chain two-column diagram (from the architecture diagram).

Say: "A database can do most of this — but only a public ledger lets anyone verify without trusting our server."

Slide 5 — Architecture & stack (40 s)
Frontend: React 18 + Vite + Tailwind + Framer Motion + Lucide, ethers.js v6, MetaMask, WebCrypto SHA-256.
Backend: FastAPI + SQLAlchemy (SQLite/PostgreSQL), web3.py read-only RPC, QR generation, Gemini AI proxy with offline fallback.
Blockchain: Solidity 0.8.24, OpenZeppelin Ownable, Hardhat, 21 tests.
Flow: browser → API (metadata + file) → MetaMask signs issueCertificate → backend confirms receipt + on-chain hash → active.
Visual: the architecture.svg diagram (clean, navy/emerald). Walk left → right.

Say: "No private keys touch our servers. The institution's wallet is the only writer, and the backend only reads the chain."

Slide 6 — Live demo (2 min, or play the recording)
Follow docs/demo-walkthrough.md:

Verify page: GREEN demo valid → ORANGE revoked → RED not found.
Upload PDF → SHA-256 compared; tampered copy → mismatch.
Institution issues a certificate on-chain (MetaMask) → tx hash shown.
Verify it → GREEN with transaction hash; revoke → ORANGE.
Student QR + employer bulk verify + CertiChain AI one question.
Fallback if the network/wallet fails: demo-mode issuance is still real app flow — clearly labelled off-chain — plus the 21 + 30 + 1 automated tests and the recorded video.

Slide 7 — Security & honesty (25 s)
Verification is deterministic: eth_call → getCertificate / getCertificateIdByHash; hash must match the exact document bytes.
Demo records are first-class labelled data (chain_mode: demo, verified: false) — never fake transactions.
Upload hardening: %PDF- magic bytes, .pdf extension, 10 MB limit, server-generated names, access-controlled downloads.
Passwords PBKDF2-SHA256; sessions HMAC-signed with expiry.
AI cannot mark anything verified — it explains; the Verify page decides.
Say: "A judge can inspect one line: verified is true only for an on-chain, non-revoked, hash-matching certificate."

Slide 8 — What's built, limits, roadmap (25 s)
Built: landing, role auth (institution/student/employer), dashboards, issuance with PDF + hash + QR, on-chain register/confirm, revocation, public verification (ID / upload / QR scan), AI assistant with fallback, 21 contract tests, 30 API tests, E2E on-chain test, full docs.
Limitations: prototype auth (no SSO), no PDF preview, no rate limiting, single non-upgradeable contract, IPFS optional.
Next: university SSO, batch issuance (CSV), W3C Verifiable Credentials, employer API keys, mainnet/L2 gas sponsorship.
Close: "CertiChain is a working prototype today — issue, verify, revoke, with cryptography doing the trust."

Q&A cheat sheet
Question	Answer
What stops a fake issuer?	onlyAuthorized modifier; owner-managed allow-list; unauthorized wallets get NotAuthorized (tested).
What if the database is hacked?	The attacker can change metadata, but verification compares against on-chain hash — the record would show hash_mismatch or not_found. Verification never trusts the DB alone for on-chain records.
Why SHA-256 and not store the PDF?	Privacy and cost: 32 bytes vs megabytes; any change to the PDF changes the hash.
What about GDPR / right to erasure?	Personal data lives off-chain and can be deleted; on-chain data is only an ID + hash + institution address, which is not personal data. Revocation covers "should no longer be accepted".
Gas cost?	~100–150k gas per issuance on an L2/testnet; a few cents. A hash-only design keeps it minimal.
What if the institution loses its wallet?	Contract owner can revoke certificates; a new wallet can be authorized. (Key-recovery policy is future work.)
Why not just a signed PDF?	Signatures verify provenance but not revocation or a public, uniform registry; a chain gives both.
Is the AI making verification decisions?	No. AI only explains; verification is server-side deterministic code from chain reads.
What happens with no internet/wallet?	Clearly-labelled demo mode, banner in the UI; nothing pretends to be an on-chain transaction.
Tests?	21 Hardhat contract tests, 30 backend API tests, 1 end-to-end on-chain lifecycle test, plus a headless-browser UI pass. Commands in the README.
Slide text tips
Keep each slide to ≤ 5 bullets / 30 words; put the detail in the speaker notes above.
Use one diagram (architecture SVG) and one screenshot of the verify result (GREEN + ORANGE + RED cards side by side).
If there is a projector, verify contrast — navy (#0b1f3a) and emerald (#10b981) were chosen for readability.