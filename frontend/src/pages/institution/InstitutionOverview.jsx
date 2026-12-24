import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  FilePlus2,
  Files,
  FlaskConical,
  Link2,
  Server,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { api } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useWallet } from "../../context/WalletContext.jsx";
import useHealth from "../../hooks/useHealth.js";
import { shortenHash } from "../../services/hash.js";
import { formatDate, formatDateTime, networkLabel } from "../../utils/chainMeta.js";
import { Spinner } from "../../components/Spinner.jsx";

export default function InstitutionOverview() {
  const { user } = useAuth();
  const { health } = useHealth();
  const wallet = useWallet();
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .listCertificates({ limit: 200 })
      .then((data) => {
        if (active) setCerts(data.items);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load certificates");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    { label: "Total issued", value: certs.length, icon: Files, tone: "text-navy-900" },
    { label: "Active", value: certs.filter((c) => c.status === "issued").length, icon: CheckCircle2, tone: "text-emerald-600" },
    { label: "Revoked", value: certs.filter((c) => c.status === "revoked").length, icon: Ban, tone: "text-orange-600" },
    { label: "On-chain", value: certs.filter((c) => c.chain_mode === "onchain" && c.status !== "pending").length, icon: Link2, tone: "text-navy-900" },
  ];

  const recent = certs.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Institution dashboard</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            Welcome, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.organization || "Your institution"} · issue, track and revoke blockchain-verified certificates.
          </p>
        </div>
        <Link to="/institution/issue" className="btn-primary shrink-0">
          <FilePlus2 className="h-4 w-4" /> Issue new certificate
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="card p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{stat.label}</span>
              <stat.icon className={`h-4 w-4 ${stat.tone}`} />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-navy-900">
              {loading ? <Spinner className="h-6 w-6 text-slate-300" /> : stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-base font-bold text-navy-900">Recently issued</h2>
            <Link to="/institution/certificates" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <p className="p-5 text-sm text-rose-600">{error}</p>
          ) : recent.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">No certificates issued yet.</p>
              <Link to="/institution/issue" className="btn-primary mt-4">
                <FilePlus2 className="h-4 w-4" /> Issue your first certificate
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent.map((cert) => (
                <Link
                  key={cert.cert_id}
                  to="/institution/certificates"
                  className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy-900/5 text-navy-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-900">{cert.student_name}</p>
                    <p className="truncate text-xs text-slate-500">
                      <span className="mono">{cert.cert_id}</span> · {cert.course}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs text-slate-500">{formatDate(cert.issue_date)}</p>
                    <p className={`text-[11px] font-semibold capitalize ${cert.status === "revoked" ? "text-orange-600" : cert.status === "pending" ? "text-amber-600" : "text-emerald-600"}`}>
                      {cert.status === "revoked" ? "Revoked" : cert.status === "pending" ? "Pending" : cert.chain_mode === "demo" ? "Demo record" : "On-chain"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
              <Server className="h-4 w-4 text-emerald-500" /> Blockchain connection
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  {health?.chain?.configured && health?.rpc_reachable ? (
                    <span className="pill bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Connected</span>
                  ) : health?.chain?.configured ? (
                    <span className="pill bg-amber-50 text-amber-700 ring-1 ring-amber-200">RPC unreachable</span>
                  ) : (
                    <span className="pill bg-violet-50 text-violet-700 ring-1 ring-violet-200">Demo mode</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Network</dt>
                <dd className="font-medium text-navy-900">{health?.chain?.chain_id ? networkLabel(health.chain.chain_id) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Contract</dt>
                <dd className="mono text-xs text-navy-900">{health?.chain?.contract_address ? shortenHash(health.chain.contract_address, 8, 6) : "Not configured"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Latest block</dt>
                <dd className="font-medium text-navy-900">{health?.chain?.block_number ?? "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
              <Wallet className="h-4 w-4 text-emerald-500" /> Issuing wallet
            </h2>
            {wallet.address ? (
              <div className="mt-3 space-y-2 text-sm">
                <p className="mono break-all text-xs text-navy-900">{wallet.address}</p>
                <p className="text-xs text-slate-500">
                  Network: {networkLabel(wallet.chainId)}
                  {wallet.wrongNetwork && <span className="ml-1 font-semibold text-amber-600">(expected {networkLabel(wallet.expectedChainId)})</span>}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Connect MetaMask from the top bar to issue certificates on-chain.</p>
            )}
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Only wallets authorized by the contract owner can issue or revoke. Demo records can be created without a wallet.
            </p>
          </div>
        </div>
      </div>

      {certs.some((c) => c.chain_mode === "demo") && (
        <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-900">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            This workspace currently shows demo records created without a blockchain connection. They are never
            presented as on-chain certificates. Last synced {formatDateTime(new Date().toISOString())}.
          </p>
        </div>
      )}
    </div>
  );
}
