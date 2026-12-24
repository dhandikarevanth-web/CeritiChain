CertiChain — 5-Minute Demo Walkthrough
A click-by-click script for judges or a recorded video. Total live time: ~5 minutes.

Before you start

Backend (uvicorn app.main:app --port 8000), frontend (npm run dev), Hardhat node (optional, for on-chain steps) are running.
If demonstrating on-chain issuance: MetaMask has the Hardhat network (chain 31337) and issuer account #1 imported and is connected (top-right shows Hardhat Local).
Browser zoom 100%, one tab on http://localhost:5173.
0:00 — Landing page (30 s)
Open http://localhost:5173.
Point out: hero tagline "Trust Every Certificate. Verify Every Achievement.", the certificate preview card with a GREEN result, and the live statistics strip below (counts come from /api/stats; the badge says either Connected to Hardhat Local or Demo registry active).
Scroll once through How it works (4 steps: authorized institution → SHA-256 fingerprint → hash on-chain → instant verification) and the Blockchain security section: on-chain list (ID, hash, issuer, timestamps, revocation, metadata URI) vs off-chain list (PDF, student name/reference, course, passwords).
Sentence to say: "Only fingerprints go on chain. The PDF and personal data stay in a private database."
0:30 — Public verification (90 s)
Click Verify Certificate in the header.
Demo examples are shown under the input. Click CC-DEMO-0001 · demo · valid → result card appears:
GREEN header "DEMO RECORD — VERIFIED (NOT ON-CHAIN)" with the violet banner explaining this is off-chain demo data. Fields: holder Aarav Sharma, Northbridge University, course, issue date, SHA-256 fingerprint, "No on-chain transaction — demo record".
Say: "Demo records are never presented as blockchain certificates — look at the banner and the 'not on-chain' line."
Click CC-DEMO-0002 · demo · revoked → ORANGE "DEMO RECORD — REVOKED", revocation reason shown.
Click CC-DEMO-9999 · not found → RED "INVALID OR NOT FOUND".
Go to the Upload PDF tab. Download the demo PDF first: open a second tab → sign in as the student (see step 12) or as employer → Certificates → download CC-DEMO-0003. Back on Verify → choose that PDF → note the browser-computed SHA-256 appearing instantly → Verify PDF fingerprint → result resolves to CC-DEMO-0003 (GREEN demo).
Ask the question judges care about: "What if someone edits the PDF?" Open the downloaded PDF in any editor, add a space, save, upload again → RED "INVALID — DOCUMENT DOES NOT MATCH" (hash mismatch). Say: "One changed byte breaks the fingerprint — metadata is never trusted."
If short on time, skip the edit and just say it; the tamper case is covered by the backend test suite and E2E test.
Optional: click Scan QR → camera opens (or use Upload QR image with a screenshot of the QR from the certificate details) → scanning redirects to /verify?id=… and verifies automatically.
2:00 — Institution: issue a certificate (2 min)
Click Sign in (top right). On the login page point out the violet Demo accounts box (institution / student / employer, password demo1234). Click Institution · Northbridge University → lands on the Institution dashboard.
Overview: stats (Total issued, Active, Revoked, On-chain), "Recently issued", right column Blockchain connection (status, network, contract, latest block) and Issuing wallet.
Click Issue Certificate in the sidebar.
Fill: Student name Aarav Sharma (or any name), Student ID STU-2026-014, Course B.Tech in Computer Science, leave issue date today, optional description.
Drag a PDF into the drop zone (or Choose PDF). The SHA-256 fingerprint (computed in your browser) appears.
Right column → Registration mode:
On-chain demo: keep Register on-chain (MetaMask). The panel shows wallet address and Contract authorization: Authorized (green). Click Issue & register on-chain → MetaMask pops up → confirm. Step tracker runs: Hash document → Save record & file → Register on-chain → Confirm receipt. Success screen shows certificate ID, fingerprint, transaction hash and block number, plus a QR code.
Say: "The backend did not trust the browser — it read the transaction receipt and the contract record and checked the hash matches before marking it active."
No MetaMask? Click Demo record (not on-chain) → violet note appears → Create demo certificate → success screen says "Saved as a clearly-labelled demo record (not registered on-chain)" and Transaction: No on-chain transaction — demo record.
Click Certificate details → modal with all fields, QR code, Copy verify link, Download PDF, Open verification page. Click Open verification page → GREEN result (with transaction hash and explorer link on Sepolia; on Hardhat there is no explorer link).
Back to Certificates in the sidebar: search box (type the student name), status filter, chain filter; click Revoke on a row → confirmation dialog with a required Revocation reason → for on-chain records MetaMask sends revokeCertificate(), then the backend verifies the revoked record. Show that the row now reads Revoked and re-verifying returns ORANGE.
Say: "Revocation is permanent and enforced by the contract — another institution's wallet cannot revoke someone else's certificate."
4:00 — Student and employer (45 s)
Sign out (sidebar bottom). Sign in → click Student demo account. Student dashboard shows certificates linked by reference STU-2026-014: cards with status badges, Details, PDF, QR code (modal with QR + verify link), Check status (modal with live verification result card).
Sign out → Sign in → Employer demo account. Employer workspace: verify by ID, Bulk verify PDFs (drop 2–3 PDFs → per-file result list), and Recent checks history stored on the device with Re-check.
4:45 — CertiChain AI + wrap-up (15–30 s)
Sidebar → CertiChain AI (or header → CertiChain AI). Badge top-right shows Offline guide (no AI key configured) or Gemini · model. Click a suggestion: "How does certificate verification work?" → answer appears, footnote says Offline guide; with a key configured it says Gemini · gemini-2.5-flash.
Say: "The AI explains — it cannot verify. Verification is deterministic on the Verify page. With no key, a built-in guide answers; if the provider fails, the reply shows a clear error banner."
Closing line: "React + FastAPI + Solidity, 21 contract tests, 30 API tests, an end-to-end on-chain test, and a working demo of issuance, verification, revocation, QR and AI. Demo records are always labelled — nothing fakes a blockchain transaction."
Backup talking points (if asked)
"Can I fake the frontend to say verified?" No — the result comes from /api/verify/*, which reads the chain. The frontend only displays it.
"What if the backend is down?" The UI shows clear error states and the Verify page reports inability to reach the API. No cached success is shown.
"Where is the transaction?" On Sepolia results link to etherscan (chainMeta.js); on local Hardhat there is no explorer, so the hash and block number are shown.
"How do you prevent duplicate certificates?" Contract rejects duplicate IDs and duplicate hashes (CertificateAlreadyExists, DuplicateHash); the database also has unique constraints and returns 409.
"Privacy?" On-chain struct has 7 scalar fields: ID, hash, issuer, issuedAt, revoked, revokedAt, metadataURI. No names, no PDFs.
"What about PII in the QR?" The QR contains only the verification URL with the certificate ID.
"What would you build next?" See docs/features-and-limitations.md road map (SSO, batch issuance, verifiable credentials/W3C VC, wallet-signed student claims, upgradeable contract, rate limiting).