// Wallet + smart contract helpers (ethers v6). All writes go through MetaMask.
import { BrowserProvider, Contract, JsonRpcProvider } from "ethers";
import artifact from "../contracts/CertiChain.json";

const ABI = artifact.abi;

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";
export const EXPECTED_CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 0) || null;
export const RPC_URL = import.meta.env.VITE_RPC_URL || "";
export const CHAIN_CONFIGURED = Boolean(CONTRACT_ADDRESS && RPC_URL);

export function hasMetaMask() {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

export async function connectWallet() {
  if (!hasMetaMask()) {
    throw new Error("MetaMask is not installed. Install the MetaMask extension to send blockchain transactions.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  const chainIdHex = await window.ethereum.request({ method: "eth_chainId" });
  return { address: accounts[0], chainId: Number(chainIdHex) };
}

export async function getConnectedWallet() {
  if (!hasMetaMask()) return null;
  const accounts = await window.ethereum.request({ method: "eth_accounts" });
  if (!accounts.length) return null;
  const chainIdHex = await window.ethereum.request({ method: "eth_chainId" });
  return { address: accounts[0], chainId: Number(chainIdHex) };
}

export async function switchNetwork() {
  if (!EXPECTED_CHAIN_ID) return;
  const hex = "0x" + EXPECTED_CHAIN_ID.toString(16);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  } catch (error) {
    if (error?.code === 4902 || error?.code === -32603) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hex,
            chainName: EXPECTED_CHAIN_ID === 31337 ? "Hardhat Localhost 31337" : `CertiChain ${EXPECTED_CHAIN_ID}`,
            rpcUrls: [RPC_URL || "http://127.0.0.1:8545"],
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          },
        ],
      });
      return;
    }
    throw error;
  }
}

export function subscribeWallet(callback) {
  if (!hasMetaMask()) return () => {};
  const onAccounts = (accounts) => callback({ type: "accounts", accounts });
  const onChain = (chainIdHex) => callback({ type: "chain", chainId: Number(chainIdHex) });
  window.ethereum.on("accountsChanged", onAccounts);
  window.ethereum.on("chainChanged", onChain);
  return () => {
    window.ethereum.removeListener("accountsChanged", onAccounts);
    window.ethereum.removeListener("chainChanged", onChain);
  };
}

function getWriteContract() {
  if (!CONTRACT_ADDRESS) throw new Error("No contract address configured (VITE_CONTRACT_ADDRESS).");
  if (!hasMetaMask()) throw new Error("MetaMask is required for blockchain transactions.");
  const provider = new BrowserProvider(window.ethereum);
  return Promise.resolve(provider).then(async (p) => {
    const signer = await p.getSigner();
    return new Contract(CONTRACT_ADDRESS, ABI, signer);
  });
}

function getReadContract() {
  const provider = RPC_URL ? new JsonRpcProvider(RPC_URL) : hasMetaMask() ? new BrowserProvider(window.ethereum) : null;
  if (!provider || !CONTRACT_ADDRESS) return null;
  return new Contract(CONTRACT_ADDRESS, ABI, provider);
}

export async function readCertificateOnChain(certId) {
  const contract = getReadContract();
  if (!contract) return null;
  try {
    const exists = await contract.certificateExists(certId);
    if (!exists) return null;
    const c = await contract.getCertificate(certId);
    return {
      certId: c.certId,
      certHash: c.certHash,
      issuer: c.issuer,
      issuedAt: Number(c.issuedAt),
      revoked: c.revoked,
      revokedAt: Number(c.revokedAt),
      metadataURI: c.metadataURI,
    };
  } catch {
    return null;
  }
}

export async function isAuthorizedIssuer(address) {
  const contract = getReadContract();
  if (!contract || !address) return null;
  try {
    return await contract.authorizedInstitutions(address);
  } catch {
    return null;
  }
}

export async function issueCertificateOnChain({ certId, certHash, metadataURI }) {
  const contract = await getWriteContract();
  try {
    const tx = await contract.issueCertificate(certId, certHash, metadataURI || "");
    const receipt = await tx.wait();
    return { txHash: tx.hash, blockNumber: receipt?.blockNumber ?? null };
  } catch (error) {
    throw new Error(explainContractError(error));
  }
}

export async function revokeCertificateOnChain({ certId, reason }) {
  const contract = await getWriteContract();
  try {
    const tx = await contract.revokeCertificate(certId, reason);
    const receipt = await tx.wait();
    return { txHash: tx.hash, blockNumber: receipt?.blockNumber ?? null };
  } catch (error) {
    throw new Error(explainContractError(error));
  }
}

function explainContractError(error) {
  const raw = error?.shortMessage || error?.reason || error?.info?.error?.message || error?.message || "Transaction failed";
  if (/NotAuthorized/i.test(raw)) return "This wallet is not an authorized institution. Ask the contract owner to call authorizeInstitution() for it.";
  if (/CertificateAlreadyExists/i.test(raw)) return "This certificate ID is already registered on-chain.";
  if (/DuplicateHash/i.test(raw)) return "This exact document fingerprint is already registered on-chain.";
  if (/user rejected|ACTION_REJECTED|denied/i.test(raw)) return "Transaction was rejected in MetaMask.";
  if (/insufficient funds/i.test(raw)) return "The wallet does not have enough gas for this transaction.";
  return raw;
}
