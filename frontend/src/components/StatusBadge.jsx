import { AlertTriangle, CheckCircle2, Clock, FlaskConical, XCircle } from "lucide-react";

export function statusMeta(cert) {
  if (!cert) return { label: "Unknown", tone: "slate", Icon: AlertTriangle };
  if (cert.status === "revoked") return { label: "Revoked", tone: "orange", Icon: XCircle };
  if (cert.status === "pending") return { label: "Pending confirmation", tone: "amber", Icon: Clock };
  if (cert.chain_mode === "demo" || cert.is_demo) return { label: "Demo record", tone: "violet", Icon: FlaskConical };
  return { label: "Issued on-chain", tone: "emerald", Icon: CheckCircle2 };
}

const TONES = {
  emerald: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  orange: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  rose: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  slate: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

export default function StatusBadge({ cert, className = "" }) {
  const { label, tone, Icon } = statusMeta(cert);
  return (
    <span className={`pill ${TONES[tone]} ${className}`}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export function ChainModeBadge({ cert }) {
  if (!cert) return null;
  const onchain = cert.chain_mode === "onchain" && cert.status !== "pending";
  return (
    <span className={`pill ${onchain ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}>
      {onchain ? "On-chain" : cert.chain_mode === "pending" ? "Pending" : "Off-chain demo"}
    </span>
  );
}
