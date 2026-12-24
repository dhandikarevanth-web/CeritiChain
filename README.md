CertiChain
Trust Every Certificate. Verify Every Achievement.

CertiChain is a full-stack, blockchain-based certificate management and verification platform built for a university hackathon. Institutions register SHA-256 fingerprints of certificate PDFs in a Solidity smart contract, students hold and share their certificates, and employers verify authenticity in seconds through a certificate ID, a PDF upload or a QR code.

Demo data is always labelled. Records created without a blockchain connection are stored as demo records and verification results explicitly say they are off-chain. Nothing in this project fabricates a blockchain transaction.

What is in this repository
Area	Path	What it does
Frontend	frontend/	React 18 + Vite + Tailwind CSS + Framer Motion + Lucide + React Router + ethers.js
Backend	backend/	Python FastAPI, SQLAlchemy (SQLite/PostgreSQL), deterministic verification, QR, Gemini AI proxy
Smart contracts	blockchain/	Solidity 0.8.24 CertiChain.sol (OpenZeppelin Ownable), Hardhat config, deploy script, 21 tests
Docs	docs/	Architecture, setup, API reference, demo walkthrough, presentation outline, features & limitations
Config	.env.example	Every configurable variable, marked public or secret
Feature summary
Professional landing page — hero, live registry statistics, how-it-works, features, on-chain vs off-chain security explanation, role cards, footer.
Role-based authentication — institution, student and employer roles; signed session tokens; protected routes; clearly-labelled demo accounts with one-tap sign in.
Institution dashboard — issue certificates (student name, reference, course, issue date, PDF upload), SHA-256 fingerprinting, unique certificate IDs, smart-contract registration through MetaMask, QR codes, searchable certificate table, permanent revocation.
Student dashboard — certificates linked by student reference, details, PDF download, QR code, verification link, live status check.
Public verification page — verify by certificate ID, by PDF upload (hash comparison against the chain) or by QR scan (camera or image upload). Results: GREEN = verified and valid, ORANGE = revoked, RED = invalid or not found. Demo results carry an explicit "demo record — not on-chain" banner.
Smart contract — institution authorization, issuance, unique IDs, SHA-256 hash registration, duplicate ID and duplicate hash prevention, verification views, revocation (issuer or owner), and events for issuance/revocation.
CertiChain AI — a dedicated assistant page. Answers via Google Gemini through the backend when GEMINI_API_KEY is set, otherwise a deterministic offline guide. It never decides verification and never invents transaction data.
API integrations — RPC provider, MetaMask, SQLite/PostgreSQL, Gemini, optional IPFS (Pinata), QR generation and scanning. Every optional integration degrades gracefully.
Architecture at a glance
Optional services

Ethereum-compatible chain

Off-chain storage

Backend (FastAPI)

Browser (React + Vite + Tailwind)

issueCertificate / revokeCertificate

eth_call (web3.py)

pin PDF (optional)

Landing · Verify · Dashboards · CertiChain AI

ethers.js + MetaMask

WebCrypto SHA-256

REST API /api/*

Deterministic verification

AI proxy (Gemini / offline guide)

QR generator

SQLite / PostgreSQL\nmetadata, users, statuses

PDF storage\nprivate files

CertiChain.sol\ncertId → certHash, issuer, timestamps, revoked

IPFS / Pinata

Gemini API

Copy
A wider diagram (with sequence flows for issuance, verification and revocation) is in 
docs/architecture.md
 and 
docs/architecture.svg
.

Tech stack
Frontend: React 18, Vite 6, Tailwind CSS 3, Lucide React, React Router 6, Framer Motion, ethers v6, qrcode, html5-qrcode
Blockchain: Solidity 0.8.24, Hardhat 2, OpenZeppelin Contracts 5, ethers v6, MetaMask
Backend: Python 3.12, FastAPI 0.115, SQLAlchemy 2, Pydantic 2, web3.py 7 (read-only RPC), httpx, qrcode, Pillow
Database: SQLite by default (zero setup); PostgreSQL via DATABASE_URL
AI: Google Gemini REST API (configurable model) with a deterministic offline fallback
Hashing: SHA-256 in the browser (WebCrypto) and re-computed on the server before anything is registered
Quick start (local, ~5 minutes)
Prerequisites: Node.js 18+ (tested on 22), Python 3.10+ (tested on 3.12), npm, MetaMask browser extension (optional for demo mode, required for on-chain issuance).

1. Clone and install
Copycd certichain

# Smart contracts
cd blockchain && npm install && cd ..

# Frontend
cd frontend && npm install && cd ..

# Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cd ..

cp .env.example .env               # defaults already work for a local demo
2. Start a local blockchain and deploy the contract
Terminal A:

Copycd blockchain
npx hardhat node
Terminal B (first time only — deploy and authorize an issuer):

Copycd blockchain
ISSUER_ADDRESSES=0x70997970C51812dc3A010C7d01b50e0d17dc79C8 \
ISSUER_NAME="Northbridge University" \
npx hardhat run scripts/deploy.js --network localhost
The deploy script writes the contract address to blockchain/deployments/localhost.json and updates RPC_URL, CHAIN_ID, CONTRACT_ADDRESS in .env plus VITE_CONTRACT_ADDRESS, VITE_CHAIN_ID, VITE_RPC_URL in frontend/.env.local automatically. (Vite reads env files only from frontend/, which is why those three values live in frontend/.env.local — see frontend/.env.example; the deploy script keeps both files in sync.)

3. Start the backend
Copycd backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
API: http://localhost:8000
Interactive API docs (Swagger): http://localhost:8000/docs
Health check: http://localhost:8000/api/health
On first start the backend creates the database, seeds clearly-labelled demo data and prints a confirmation.

4. Start the frontend
Copycd frontend
npm run dev
Open http://localhost:5173.

5. Sign in and try it
Open http://localhost:5173/login and use a one-tap demo account (password for all: demo1234):

Role	Email	Notes
Institution	institution@demo.certichain	Northbridge University
Institution	registrar@techsphere.demo	TechSphere Institute
Student	student@demo.certichain	reference STU-2026-014
Employer	employer@demo.certichain	Helix Labs
Demo certificates in the seeded registry:

Certificate ID	Holder	Institution	Status	What it demonstrates
CC-DEMO-0001	Aarav Sharma	Northbridge University	Active (demo)	GREEN · valid demo record
CC-DEMO-0002	Meera Iyer	TechSphere Institute	Revoked (demo)	ORANGE · revoked demo record
CC-DEMO-0003	Rohan Patel	TechSphere Institute	Active (demo)	Second valid example (upload this PDF to test hash matching)
CC-DEMO-9999	—	—	Not registered	RED · invalid or not found
To test real on-chain issuance as the institution:

Add MetaMask network Hardhat Localhost 31337 (http://127.0.0.1:8545, chain ID 31337) and import Hardhat account #1 — private key 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d (local test key only, never use on a real network).
Sign in as institution@demo.certichain, connect MetaMask, open Issue Certificate, choose Register on-chain (MetaMask), upload a PDF and submit.
The frontend asks MetaMask to call issueCertificate(certId, hash, metadataURI), waits for the receipt, then the backend independently verifies the receipt and on-chain record before marking the certificate active.
Open /verify?id=<certificate id> — the result is GREEN, with the transaction hash and block number.
Deploying to Sepolia: set SEPOLIA_RPC_URL and DEPLOYER_PRIVATE_KEY in .env, then npx hardhat run scripts/deploy.js --network sepolia and run the backend with that contract address. The deployer becomes the contract owner and first authorized institution.

