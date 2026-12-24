CertiChain — Setup & Run Guide
This guide covers prerequisites, a fresh local install, MetaMask configuration, Sepolia deployment, tests and troubleshooting.

1. Prerequisites
Tool	Version tested	Check
Node.js	22 (any 18+)	node -v
npm	10	npm -v
Python	3.12 (any 3.10+)	python3 --version
Git	any	git --version
MetaMask	browser extension	optional — only for on-chain issuance/revocation
Chrome / Firefox / Edge	recent	camera QR scanning needs a modern browser
Ports used locally: 5173 (frontend), 8000 (API), 8545 (Hardhat node).

2. Fresh install
Copycd certichain

# --- smart contracts ---
cd blockchain
npm install
cd ..

# --- frontend ---
cd frontend
npm install
cd ..

# --- backend ---
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cd ..

# --- configuration ---
cp .env.example .env
The defaults in .env work for a local demo: empty RPC_URL / CONTRACT_ADDRESS means the app starts in demo mode; empty GEMINI_API_KEY means CertiChain AI uses the offline guide.

npm cache permission error? (EACCES ... /opt/npm-cache or ~/.npm): run npm config set cache ~/.npm-cache or prefix the command with npm_config_cache=/tmp/npm-cache.

3. Option A — Demo mode only (no blockchain, 2 minutes)
Skip the Hardhat node and deploy.

Copy# terminal 1 — API
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --port 8000

# terminal 2 — web app
cd frontend && npm run dev
Open http://localhost:5173. Everything works: login as the demo institution, issue a demo certificate, verify it, revoke it, browse student and employer dashboards, chat with the offline AI guide. Every record is labelled demo / not on-chain and GET /api/verify/{id} returns verified: false with chain_mode: "demo".

4. Option B — Full local blockchain (Hardhat + MetaMask)
4.1 Start the Hardhat node
Copy# terminal 1
cd blockchain
npx hardhat node
This prints 20 funded test accounts and serves JSON-RPC at http://127.0.0.1:8545 (chain ID 31337). Keep this terminal running; restarting the node resets all chain state.

4.2 Deploy and authorize an institution wallet
Copy# terminal 2 (first run only)
cd blockchain
ISSUER_ADDRESSES=0x70997970C51812dc3A010C7d01b50e0d17dc79C8 \
ISSUER_NAME="Northbridge University" \
npx hardhat run scripts/deploy.js --network localhost
0x7099…79C8 is Hardhat account #1. The deployer (account #0) is automatically authorized as the contract owner/first institution.
The script writes blockchain/deployments/localhost.json, updates .env (RPC_URL, CHAIN_ID, CONTRACT_ADDRESS) and frontend/.env.local (VITE_CONTRACT_ADDRESS, VITE_CHAIN_ID, VITE_RPC_URL). Vite reads env files only from frontend/, so the VITE_* values must live in frontend/.env.local (template: frontend/.env.example); if you edit them by hand, restart npm run dev.
Re-running the deploy creates a new contract address and overwrites those env entries.
The contract ABI files (frontend/src/contracts/CertiChain.json, backend/app/contracts/CertiChain.json) are already included. If you change the contract, regenerate them: npx hardhat compile && npx hardhat run scripts/exportAbi.js

4.3 Start the backend and frontend
Copy# terminal 3
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --port 8000

# terminal 4
cd frontend && npm run dev
Confirm the connection: http://localhost:8000/api/health should show "chain": {"configured": true, "chain_id": 31337, "block_number": <n>} and "rpc_reachable": true.

4.4 Configure MetaMask for localhost
MetaMask → Add network manually
Network name: Hardhat Localhost 31337
RPC URL: http://127.0.0.1:8545
Chain ID: 31337
Currency symbol: ETH
Import the issuer account: Import account → private key 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d (Hardhat account #1 — local test key only; never use on a real network).
In CertiChain click Connect Wallet (top bar). The badge shows Hardhat Local.
The frontend uses ISSUER_ADDRESSES=0x7099…79C8 as the authorized institution for Northbridge University (the demo institution@demo.certichain account). If you import a different account, authorize it from the owner account:

Copy// hardhat console --network localhost, from the owner account (account #0)
await (await ethers.getContractAt("CertiChain", "<CONTRACT_ADDRESS>"))
  .authorizeInstitution("<yourAddress>", "Your Institution");
or run ISSUER_ADDRESSES=<yourAddress> npx hardhat run scripts/deploy.js --network localhost again.

4.5 Try real on-chain issuance
Sign in as institution@demo.certichain / demo1234.
Issue Certificate → fill in the form, upload any PDF → keep the mode Register on-chain (MetaMask).
Confirm in MetaMask. The step tracker runs: hash document → save record & file → register on-chain → confirm receipt.
Open /verify?id=<new certificate ID> → GREEN · VERIFIED AND VALID, with the transaction hash and block number.
5. Option C — Deploy to Sepolia
Fund a wallet with Sepolia ETH (faucet) and copy its private key.
In .env:
CopySEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<your-key>
DEPLOYER_PRIVATE_KEY=0x<deployer-key>
Deploy:
Copycd blockchain
npx hardhat run scripts/deploy.js --network sepolia
The script updates .env and frontend/.env.local with the Sepolia chain ID (11155111), RPC URL and contract address.
Restart the backend. Add MetaMask network Sepolia (it is built in), import the issuer wallet, and optionally authorize it with ISSUER_ADDRESSES=<address> npx hardhat run scripts/deploy.js --network sepolia on the first deploy.
frontend/src/utils/chainMeta.js already knows Sepolia's explorer (https://sepolia.etherscan.io) so transaction links appear on verification results.
Keep DEPLOYER_PRIVATE_KEY out of git. It is only used by the Hardhat scripts; the backend and browser never read it.

6. Running tests
Copy# Smart contracts (21 tests)
cd blockchain && npx hardhat test

# Backend (30 API/unit tests; the chain E2E test runs only when a local chain + API are up)
cd backend && .venv/bin/python -m pytest -q

# Backend on-chain E2E explicitly (requires: hardhat node running, contract deployed, API on :8000)
cd backend && .venv/bin/python -m pytest tests/test_e2e_local_chain.py -q

# Frontend production build (catches import/syntax errors)
cd frontend && npm run build
Expected: 21 passing, 30 passed (+ 1 passed for the E2E when a local chain is running, otherwise 1 skipped).

7. Reset / clean state
What	How
Reset the local chain	Stop the Hardhat node and start it again, then redeploy (scripts/deploy.js), restart the backend
Reset the database and demo data	Stop the backend, delete backend/data/certichain.db and the demo files in backend/storage/certificates/, start the backend again — it re-seeds automatically
Start with an empty database	Set DEMO_MODE=false in .env before the first start
Disable demo records entirely	DEMO_MODE=false (issuance in demo mode returns 400)
Fresh frontend build	Delete frontend/dist and frontend/.env.local if needed, then npm run build
8. Environment variables
See 
.env.example
 for every variable with comments on whether it is public or secret. Summary:

Public (safe in the browser / git): RPC_URL, CHAIN_ID, CONTRACT_ADDRESS, SEPOLIA_RPC_URL, ISSUER_ADDRESSES, ISSUER_NAME, FRONTEND_URL, MAX_UPLOAD_MB, CORS_ORIGINS, DEMO_MODE, GEMINI_MODEL, IPFS_API_URL, IPFS_GATEWAY, and all VITE_* variables.

Secret (server-side only): DEPLOYER_PRIVATE_KEY, SECRET_KEY, DATABASE_URL (if it contains a password), SUPABASE_ANON_KEY, GEMINI_API_KEY, IPFS_API_KEY.

Rules of thumb:

Anything prefixed VITE_ is embedded in the JavaScript bundle — never put a secret there.
The API key for Gemini/IPFS is used only by FastAPI (backend/app/services/ai.py, ipfs.py).
9. Troubleshooting
Symptom	Cause / fix
Cannot reach the CertiChain API. Is the backend running on port 8000?	Start uvicorn in backend/, check http://localhost:8000/api/health. In dev the frontend proxies /api to 127.0.0.1:8000 (see vite.config.js; override with VITE_API_PROXY).
Landing stats show — and banners say demo	Backend is not reachable, or .env has no RPC_URL/CONTRACT_ADDRESS (demo mode).
Dashboard shows the violet "Demo mode" banner although the chain is running	Backend was started before .env was updated → restart uvicorn. Check /api/health.
"This wallet is not an authorized institution"	Authorize the wallet (see §4.4) or import Hardhat account #1 (the issuer wallet). Switch to demo mode to test without a wallet.
MetaMask shows the wrong network / switch prompt	Use the top-bar "Switch to Hardhat Local" button, or add the network (chain ID 31337, RPC http://127.0.0.1:8545).
Issuance stays "pending" / "Retry blockchain registration"	The MetaMask transaction was rejected or failed, or the node was restarted. Retry from the error panel or from the certificate row's Complete button (if the chain state survived).
QR scanner says camera unavailable	Grant camera permission, or use Upload QR image instead. Camera APIs also need localhost or HTTPS.
EACCES on npm cache	npm_config_cache=/tmp/npm-cache npm install, or npm config set cache ~/.npm-cache.
Hardhat cannot download solc (firewall)	The compiler is cached after the first successful compile; on a restricted network pre-install solc or run where binaries.soliditylang.org is reachable.
Port already in use	uvicorn ... --port 8001 (and VITE_API_PROXY=http://127.0.0.1:8001 npm run dev), or vite --port 5174.
AI answer says "Offline guide" despite a key	GEMINI_API_KEY is empty or the backend was not restarted; /api/ai/status shows configured: true/false. If the provider call fails, the reply includes an error banner explaining why.
Duplicate document rejected (409)	The exact PDF bytes are already registered (same SHA-256). That is intended duplicate protection.
Demo certificate missing after restart with DEMO_MODE=false	Demo data is only seeded when DEMO_MODE is true and the database is empty.
10. Scripts reference
Command	Directory	Purpose
npm run dev	frontend	Vite dev server on :5173 with /api proxy
npm run build / npm run preview	frontend	Production bundle / local preview on :4173 (proxied /api)
uvicorn app.main:app --reload --port 8000	backend	API + Swagger at /docs
pytest -q	backend	30 API tests + conditional E2E
npx hardhat node	blockchain	Local chain on :8545
npx hardhat compile	blockchain	Compile CertiChain.sol
npx hardhat test	blockchain	21 contract tests
npx hardhat run scripts/deploy.js --network localhost	blockchain	Deploy + authorize + write env
npx hardhat run scripts/exportAbi.js	blockchain	Copy ABI to frontend/backend