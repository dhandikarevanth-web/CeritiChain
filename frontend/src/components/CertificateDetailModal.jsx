import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Download, ExternalLink, FileText, MapPin } from "lucide-react";
import Modal from "./Modal.jsx";
import QrCodePanel from "./QrCodePanel.jsx";
import StatusBadge, { ChainModeBadge } from "./StatusBadge.jsx";
import { Spinner } from "./Spinner.jsx";
import { api } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { formatBytes, formatDate, formatDateTime } from "../utils/chainMeta.js";

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
      <dt className="w-44 shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-sm text-navy-900">{children ?? "—"}</dd>
    </div>
  );
}

export default function CertificateDetailModal({ cert, open, onClose, allowDownload = true }) {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!cert) return null;
  const verifyUrl = cert.verify_url || `${window.location.origin}/verify?id=${cert.cert_id}`;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await api.downloadCertificate(cert.cert_id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = cert.file_name || `${cert.cert_id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err.message || "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      toast.success("Verification link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={cert.course}
      subtitle={`Certificate ${cert.cert_id}`}
      maxWidth="max-w-3xl"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge cert={cert} />
        <ChainModeBadge cert={cert} />
        {cert.is_demo && <span className="pill bg-violet-50 text-violet-700 ring-1 ring-violet-200">Demo data</span>}
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_auto]">
        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/40 px-4">
          <Row label="Holder">{cert.student_name}</Row>
          <Row label="Student reference">
            <span className="mono">{cert.student_ref || "—"}</span>
          </Row>
          <Row label="Institution">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {cert.institution_name}
            </span>
          </Row>
          <Row label="Issue date">{formatDate(cert.issue_date)}</Row>
          {cert.description && <Row label="Description">{cert.description}</Row>}
          <Row label="Document">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              {cert.file_name || "certificate.pdf"} · {formatBytes(cert.file_size)}
            </span>
          </Row>
          <Row label="SHA-256 fingerprint">
            <span className="mono block break-all text-[12px] leading-5">{cert.file_sha256}</span>
          </Row>
          <Row label="Metadata URI">
            <span className="mono break-all text-[12px]">{cert.metadata_uri || "—"}</span>
          </Row>
          <Row label="Transaction hash">
            {cert.tx_hash ? (
              <span className="mono break-all text-[12px]">{cert.tx_hash}</span>
            ) : (
              <span className="text-slate-500">No on-chain transaction (demo record)</span>
            )}
          </Row>
          {cert.block_number != null && <Row label="Block number">{cert.block_number}</Row>}
          {cert.revoke_reason && <Row label="Revocation reason">{cert.revoke_reason}</Row>}
          {cert.revoked_at && <Row label="Revoked at">{formatDateTime(cert.revoked_at)}</Row>}
        </dl>

        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <QrCodePanel value={verifyUrl} size={168} />
          <p className="text-center text-xs text-slate-500">Scan to verify this certificate</p>
          <button onClick={handleCopy} className="btn-ghost !px-3 !py-2 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            Copy verify link
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Link to={`/verify?id=${encodeURIComponent(cert.cert_id)}`} className="btn-ghost" onClick={onClose}>
          <ExternalLink className="h-4 w-4" /> Open verification page
        </Link>
        {allowDownload && (
          <button className="btn-primary" onClick={handleDownload} disabled={downloading}>
            {downloading ? <Spinner /> : <Download className="h-4 w-4" />} Download PDF
          </button>
        )}
      </div>
    </Modal>
  );
}
