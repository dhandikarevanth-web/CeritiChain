import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, RefreshCw, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import CertificateTable from "../../components/CertificateTable.jsx";
import CertificateDetailModal from "../../components/CertificateDetailModal.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { useWallet } from "../../context/WalletContext.jsx";
import { api } from "../../services/api.js";
import { CHAIN_CONFIGURED, issueCertificateOnChain, revokeCertificateOnChain } from "../../services/chain.js";
import { networkLabel } from "../../utils/chainMeta.js";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "issued", label: "Active / issued" },
  { value: "revoked", label: "Revoked" },
  { value: "pending", label: "Pending confirmation" },
];

export default function InstitutionCertificates() {
  const toast = useToast();
  const wallet = useWallet();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [chainMode, setChainMode] = useState("all");
  const [selected, setSelected] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const [completing, setCompleting] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.listCertificates({ q: query.trim() || undefined, status, chain_mode: chainMode, limit: 200 });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err.message || "Could not load certificates");
    } finally {
      setLoading(false);
    }
  }, [query, status, chainMode]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const pendingCount = useMemo(() => items.filter((c) => c.status === "pending").length, [items]);

  const handleRevoke = async (reason) => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const cert = revokeTarget;
      if (cert.chain_mode === "onchain") {
        if (!CHAIN_CONFIGURED) throw new Error("This certificate is on-chain but the frontend has no chain configuration to revoke it.");
        if (!wallet.address) throw new Error("Connect the issuing institution wallet (MetaMask) to revoke an on-chain certificate.");
        if (wallet.wrongNetwork) throw new Error(`Switch MetaMask to ${networkLabel(wallet.expectedChainId)} first.`);
        const { txHash } = await revokeCertificateOnChain({ certId: cert.cert_id, reason });
        await api.revokeCertificate(cert.cert_id, reason, txHash);
      } else {
        await api.revokeCertificate(cert.cert_id, reason);
      }
      toast.success(`Certificate ${cert.cert_id} revoked`);
      setRevokeTarget(null);
      load();
    } catch (err) {
      toast.error(err.message || "Revocation failed");
    } finally {
      setRevoking(false);
    }
  };

  const handleComplete = async (cert) => {
    setCompleting(cert.cert_id);
    try {
      if (!CHAIN_CONFIGURED) throw new Error("Blockchain is not configured in this frontend build.");
      if (!wallet.address) throw new Error("Connect MetaMask first.");
      const { txHash } = await issueCertificateOnChain({
        certId: cert.cert_id,
        certHash: cert.file_sha256,
        metadataURI: cert.metadata_uri,
      });
      await api.confirmIssuance(cert.cert_id, txHash, wallet.address);
      toast.success(`Certificate ${cert.cert_id} registered on-chain`);
      load();
    } catch (err) {
      toast.error(err.message || "Could not complete the registration");
    } finally {
      setCompleting("");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Institution dashboard</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">Issued certificates</h1>
          <p className="mt-1 text-sm text-slate-600">Search, inspect and revoke certificates issued by your institution.</p>
        </div>
        <button onClick={load} className="btn-ghost shrink-0 !py-2 text-sm" disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input !pl-9"
              placeholder="Search by certificate ID, holder, reference or course..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select className="input lg:w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <select className="input lg:w-44" value={chainMode} onChange={(e) => setChainMode(e.target.value)}>
            <option value="all">All records</option>
            <option value="onchain">On-chain</option>
            <option value="demo">Demo records</option>
          </select>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing {items.length} of {total} certificate{total === 1 ? "" : "s"}
          {pendingCount > 0 && <span className="ml-1 text-amber-600">· {pendingCount} awaiting blockchain confirmation</span>}
        </p>
      </div>

      {error ? (
        <div className="card border-rose-200 p-6 text-center text-sm text-rose-700">{error}</div>
      ) : !loading && items.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No certificates found"
          description={query || status !== "all" || chainMode !== "all" ? "Try clearing the filters or search term." : "Issue your first certificate to see it here."}
        />
      ) : (
        <CertificateTable
          certificates={items}
          loading={loading}
          onView={setSelected}
          actions={(cert) =>
            cert.status === "pending" ? (
              <button
                className="btn-ghost !px-2.5 !py-1.5 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  handleComplete(cert);
                }}
                disabled={completing === cert.cert_id}
                title="Send the pending registration transaction"
              >
                {completing === cert.cert_id ? "..." : <ShieldCheck className="h-3.5 w-3.5" />} Complete
              </button>
            ) : cert.status === "revoked" ? (
              <span className="pill bg-orange-50 text-orange-700 ring-1 ring-orange-200">Revoked</span>
            ) : (
              <button
                className="btn-ghost !px-2.5 !py-1.5 text-xs text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                onClick={(e) => {
                  e.stopPropagation();
                  setRevokeTarget(cert);
                }}
              >
                <Ban className="h-3.5 w-3.5" /> Revoke
              </button>
            )
          }
        />
      )}

      <CertificateDetailModal cert={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => !revoking && setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title="Revoke this certificate?"
        description={
          revokeTarget
            ? `${revokeTarget.cert_id} · ${revokeTarget.student_name}. Revocation is permanent and will be shown on verification.`
            : ""
        }
        confirmLabel={revokeTarget?.chain_mode === "onchain" ? "Revoke on-chain" : "Revoke demo record"}
        tone="danger"
        busy={revoking}
        requireReason
        reasonLabel="Revocation reason"
        reasonPlaceholder="e.g. Issued in error / incorrect details"
      >
        {revokeTarget?.chain_mode === "onchain" && (
          <p className="mb-1 rounded-xl bg-navy-50 px-3 py-2.5 text-xs text-navy-800">
            This certificate is on-chain. Your institution wallet will send a <span className="mono">revokeCertificate()</span>{" "}
            transaction; the backend then verifies the revoked record before updating the status.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
