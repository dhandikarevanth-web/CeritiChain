import { motion } from "framer-motion";
import {
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  XCircle,
} from "lucide-react";
import { explorerTxUrl, formatDate, formatDateTime } from "../utils/chainMeta.js";
import { shortenHash } from "../services/hash.js";

const STATUS_STYLES = {
  verified: {
    Icon: ShieldCheck,
    wrapper: "border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-white",
    banner: "bg-emerald-500",
    chip: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
  },
  revoked: {
    Icon: Ban,
    wrapper: "border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white",
    banner: "bg-orange-500",
    chip: "bg-orange-100 text-orange-800",
    dot: "bg-orange-500",
  },
  not_found: {
    Icon: XCircle,
    wrapper: "border-rose-300 bg-gradient-to-br from-rose-50 via-white to-white",
    banner: "bg-rose-500",
    chip: "bg-rose-100 text-rose-800",
    dot: "bg-rose-500",
  },
  hash_mismatch: {
    Icon: FileWarning,
    wrapper: "border-rose-300 bg-gradient-to-br from-rose-50 via-white to-white",
    banner: "bg-rose-500",
    chip: "bg-rose-100 text-rose-800",
    dot: "bg-rose-500",
  },
  pending: {
    Icon: Clock,
    wrapper: "border-amber-300 bg-gradient-to-br from-amber-50 via-white to-white",
    banner: "bg-amber-500",
    chip: "bg-amber-100 text-amber-800",
    dot: "bg-amber-500",
  },
  demo_verified: {
    Icon: FlaskConical,
    wrapper: "border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-white",
    banner: "bg-emerald-500",
    chip: "bg-violet-100 text-violet-800",
    dot: "bg-emerald-500",
  },
  demo_revoked: {
    Icon: FlaskConical,
    wrapper: "border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white",
    banner: "bg-orange-500",
    chip: "bg-violet-100 text-violet-800",
    dot: "bg-orange-500",
  },
  chain_unavailable: {
    Icon: WifiOff,
    wrapper: "border-slate-300 bg-gradient-to-br from-slate-50 via-white to-white",
    banner: "bg-slate-500",
    chip: "bg-slate-200 text-slate-700",
    dot: "bg-slate-500",
  },
};

function Field({ label, children, wide = false }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-navy-900">{children ?? "—"}</dd>
    </div>
  );
}

export default function VerifyResultCard({ result, compact = false }) {
  if (!result) return null;
  const style = STATUS_STYLES[result.status] || STATUS_STYLES.chain_unavailable;
  const { Icon } = style;
  const cert = result.certificate;
  const isDemo = result.chain_mode === "demo" || result.status.startsWith("demo_");
  const txUrl = cert?.tx_hash ? explorerTxUrl(result.chain?.chain_id, cert.tx_hash) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`overflow-hidden rounded-3xl border shadow-soft ${style.wrapper}`}
    >
      <div className={`${style.banner} px-5 py-4 text-white sm:px-6`}>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20 backdrop-blur">
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Verification result</p>
            <h3 className="font-display text-lg font-extrabold leading-tight sm:text-xl">{result.headline}</h3>
          </div>
        </div>
      </div>

      <div className="space-y-5 px-5 py-5 sm:px-6">
        <p className="text-sm leading-relaxed text-slate-700">{result.message}</p>

        {isDemo && (
          <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Demo record — not a blockchain certificate.</strong> This result comes from the clearly-labelled
              off-chain demo registry{result.chain?.configured ? " because no matching record exists in the smart contract" : " because no blockchain is configured"}.
            </p>
          </div>
        )}

        {cert && (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-2xl border border-slate-200 bg-white/80 p-4 sm:grid-cols-2 sm:p-5">
            <Field label="Certificate ID">
              <span className="mono">{cert.cert_id}</span>
            </Field>
            <Field label="Status">
              <span className={`pill ${style.chip}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {result.headline}
              </span>
            </Field>
            <Field label="Issuing institution">{cert.institution_name || "Not available in the off-chain database"}</Field>
            <Field label="Certificate holder">{cert.student_name || "Not available in the off-chain database"}</Field>
            {!compact && <Field label="Course / achievement">{cert.course || "—"}</Field>}
            <Field label="Issue date">{formatDate(cert.issue_date)}</Field>
            {!compact && (
              <Field label="Document fingerprint (SHA-256)" wide>
                <span className="mono block break-all text-[12px] leading-5">{cert.file_sha256 || result.checked_hash || "—"}</span>
              </Field>
            )}
            <Field label="Blockchain transaction" wide>
              {cert.tx_hash ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="mono break-all text-[12px]">{cert.tx_hash}</span>
                  {txUrl && (
                    <a href={txUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">
                      View on explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </span>
              ) : (
                <span className="text-slate-500">
                  {isDemo ? "None — demo record, not registered on-chain" : cert.status === "pending" ? "Awaiting confirmation" : "—"}
                </span>
              )}
            </Field>
            {cert.revoke_reason && (
              <Field label="Revocation reason">{cert.revoke_reason}</Field>
            )}
            {cert.block_number != null && <Field label="Block number">{cert.block_number}</Field>}
            {cert.issuer_address && (
              <Field label="Issuer wallet">
                <span className="mono text-[12px]">{cert.issuer_address}</span>
              </Field>
            )}
          </dl>
        )}

        {result.reasons?.length > 0 && (
          <ul className="space-y-1.5 text-sm text-slate-600">
            {result.reasons.map((reason, index) => (
              <li key={index} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/70 pt-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            Determined by the blockchain record — never by AI
          </span>
          <span>Checked {formatDateTime(result.checked_at)}</span>
          {result.chain?.configured && result.chain?.contract_address && (
            <span className="mono">Contract {shortenHash(result.chain.contract_address, 8, 6)}</span>
          )}
          {result.checked_hash && !cert && <span className="mono">Hash {shortenHash(result.checked_hash, 10, 8)}</span>}
          {result.checked_cert_id && <span className="mono">ID {result.checked_cert_id}</span>}
        </div>
      </div>
    </motion.div>
  );
}
