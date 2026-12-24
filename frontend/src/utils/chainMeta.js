export const KNOWN_NETWORKS = {
  31337: { name: "Hardhat Local", explorer: "", currency: "ETH" },
  11155111: { name: "Sepolia Testnet", explorer: "https://sepolia.etherscan.io", currency: "SepoliaETH" },
  1: { name: "Ethereum Mainnet", explorer: "https://etherscan.io", currency: "ETH" },
  137: { name: "Polygon", explorer: "https://polygonscan.com", currency: "POL" },
  80002: { name: "Polygon Amoy", explorer: "https://amoy.polygonscan.com", currency: "POL" },
  84532: { name: "Base Sepolia", explorer: "https://sepolia.basescan.org", currency: "ETH" },
};

export function networkLabel(chainId) {
  if (!chainId) return "Unknown network";
  return KNOWN_NETWORKS[Number(chainId)]?.name || `Chain ${chainId}`;
}

export function explorerTxUrl(chainId, txHash) {
  const base = KNOWN_NETWORKS[Number(chainId)]?.explorer;
  if (!base || !txHash) return null;
  return `${base}/tx/${txHash}`;
}

export function explorerAddressUrl(chainId, address) {
  const base = KNOWN_NETWORKS[Number(chainId)]?.explorer;
  if (!base || !address) return null;
  return `${base}/address/${address}`;
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ROLE_HOME = {
  institution: "/institution",
  student: "/student",
  employer: "/employer",
};
