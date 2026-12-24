import { AlertTriangle, ChevronDown, LogOut, Wallet } from "lucide-react";
import { useWallet } from "../context/WalletContext.jsx";
import { shortenHash } from "../services/hash.js";
import { networkLabel } from "../utils/chainMeta.js";
import { Spinner } from "./Spinner.jsx";

export default function WalletButton({ compact = false }) {
  const { address, chainId, connect, disconnect, connecting, wrongNetwork, switchNetwork, hasMetaMask, expectedChainId } = useWallet();

  if (!address) {
    return (
      <button
        onClick={() => connect().catch(() => {})}
        disabled={connecting}
        className="btn-ghost !py-2 !px-3 text-xs sm:text-sm"
        title={hasMetaMask ? "Connect MetaMask" : "MetaMask not detected"}
      >
        {connecting ? <Spinner /> : <Wallet className="h-4 w-4" />}
        <span className="hidden sm:inline">Connect Wallet</span>
        <span className="sm:hidden">Wallet</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {wrongNetwork ? (
        <button onClick={() => switchNetwork().catch(() => {})} className="pill bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Switch to {networkLabel(expectedChainId)}</span>
          <span className="sm:hidden">Wrong network</span>
        </button>
      ) : (
        <span className="pill hidden bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 md:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {networkLabel(chainId)}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 shadow-sm">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        {shortenHash(address, 6, 4)}
      </span>
      {!compact && (
        <button onClick={disconnect} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title="Disconnect (local only)">
          <LogOut className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
