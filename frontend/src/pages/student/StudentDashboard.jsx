import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Ban, CheckCircle2, Download, FileText, GraduationCap, QrCode, ShieldCheck } from "lucide-react";
import EmptyState from "../../components/EmptyState.jsx";
import VerifyResultCard from "../../components/VerifyResultCard.jsx";
import CertificateDetailModal from "../../components/CertificateDetailModal.jsx";
import Modal from "../../components/Modal.jsx";
import StatusBadge, { ChainModeBadge } from "../../components/StatusBadge.jsx";
import QrCodePanel from "../../components/QrCodePanel.jsx";
import { Spinner } from "../../components/Spinner.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../services/api.js";
import { formatDate } from "../../utils/chainMeta.js";

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [qrCert, setQrCert] = useState(null);
  const [checking, setChecking] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [downloading, setDownloading] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.listCertificates({ limit: 100 });
      setItems(data.items);
    } catch (err) {
      setError(err.message || "Could not load your certificates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownload = async (cert) => {
    setDownloading(cert.cert_id);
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
      setDownloading("");
    }
  };

  const handleCheck = async (cert) => {
    setChecking(cert.cert_id);
    try {
      const result = await api.verifyById(cert.cert_id);
      setVerifyResult(result);
    } catch (err) {
      toast.error(err.message || "Could not check the verification status");
    } finally {
      setChecking("");
    }
  };

  const active = items.filter((c) => c.status === "issued").length;
  const revoked = items.filter((c) => c.status === "revoked").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Student dashboard</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          Your certificates
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Certificates issued to student reference <span className="mono font-semibold">{user.student_ref || "—"}</span>.
          {!user.student_ref && " Add your student reference when registering to link certificates to your account."}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total", value: items.length, icon: FileText, tone: "text-navy-900" },
          { label: "Active", value: active, icon: CheckCircle2, tone: "text-emerald-600" },
          { label: "Revoked", value: revoked, icon: Ban, tone: "text-orange-600" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{stat.label}</span>
              <stat.icon className={`h-4 w-4 ${stat.tone}`} />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">
              {loading ? <Spinner className="h-5 w-5 text-slate-300" /> : stat.value}
            </p>
          </div>
        ))}
      </div>

      {error ? (
        <div className="card border-rose-200 p-6 text-center text-sm text-rose-700">{error}</div>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-3xl bg-slate-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No certificates yet"
          description="When your institution issues a certificate with your student reference, it will appear here automatically."
          action={
            <button className="btn-ghost" onClick={load}>
              <ShieldCheck className="h-4 w-4" /> Check again
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((cert, index) => (
            <motion.div
              key={cert.cert_id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card overflow-hidden"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 text-emerald-400">
                    <Award className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <button onClick={() => setSelected(cert)} className="text-left">
                      <h2 className="truncate font-display text-base font-bold text-navy-900 hover:text-emerald-600">{cert.course}</h2>
                    </button>
                    <p className="truncate text-xs text-slate-500">{cert.institution_name}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge cert={cert} />
                </div>
              </div>

              <div className="space-y-2 px-5 py-4 text-sm">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Certificate ID</span>
                  <span className="mono font-semibold text-navy-900">{cert.cert_id}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Issued</span>
                  <span className="font-medium text-navy-900">{formatDate(cert.issue_date)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Registry</span>
                  <ChainModeBadge cert={cert} />
                </div>
                {cert.revoke_reason && (
                  <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">
                    Revoked: {cert.revoke_reason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => setSelected(cert)}>
                  <FileText className="h-3.5 w-3.5" /> Details
                </button>
                <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => handleDownload(cert)} disabled={downloading === cert.cert_id}>
                  {downloading === cert.cert_id ? <Spinner className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />} PDF
                </button>
                <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => setQrCert(cert)}>
                  <QrCode className="h-3.5 w-3.5" /> QR code
                </button>
                <button className="btn-primary !px-3 !py-2 text-xs" onClick={() => handleCheck(cert)} disabled={checking === cert.cert_id}>
                  {checking === cert.cert_id ? <Spinner className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />} Check status
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <CertificateDetailModal cert={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />

      <Modal
        open={Boolean(qrCert)}
        onClose={() => setQrCert(null)}
        title="Certificate QR code"
        subtitle={qrCert ? `${qrCert.cert_id} · ${qrCert.course}` : ""}
        maxWidth="max-w-sm"
      >
        {qrCert && (
          <div className="flex flex-col items-center gap-3">
            <QrCodePanel value={qrCert.verify_url} size={220} />
            <p className="text-center text-xs text-slate-500">
              Show this at an interview or paste the link below. Employers scan it to open the public verification page.
            </p>
            <p className="mono w-full break-all rounded-xl bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-600">{qrCert.verify_url}</p>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(verifyResult)}
        onClose={() => setVerifyResult(null)}
        title="Live verification status"
        subtitle="Read directly from the registry"
        maxWidth="max-w-2xl"
      >
        {verifyResult && <VerifyResultCard result={verifyResult} compact />}
      </Modal>
    </div>
  );
}
