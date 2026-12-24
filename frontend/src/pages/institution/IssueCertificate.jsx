import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  FlaskConical,
  Link2,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  Wallet,
  X,
} from "lucide-react";
import CertificateDetailModal from "../../components/CertificateDetailModal.jsx";
import QrCodePanel from "../../components/QrCodePanel.jsx";
import { Spinner } from "../../components/Spinner.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useWallet } from "../../context/WalletContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../services/api.js";
import { sha256FileHex } from "../../services/hash.js";
import {
  CHAIN_CONFIGURED,
  isAuthorizedIssuer,
  issueCertificateOnChain,
} from "../../services/chain.js";
import { explorerTxUrl, formatBytes, networkLabel } from "../../utils/chainMeta.js";

const STEPS = [
  { key: "hashing", label: "Hash document" },
  { key: "uploading", label: "Save record & file" },
  { key: "registering", label: "Register on-chain" },
  { key: "confirming", label: "Confirm receipt" },
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function StepTracker({ step }) {
  const index = STEPS.findIndex((s) => s.key === step);
  return (
    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {STEPS.map((item, i) => {
        const done = index > i || step === "done";
        const active = item.key === step;
        return (
          <div
            key={item.key}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
              done
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : active
                ? "border-navy-300 bg-navy-50 text-navy-900"
                : "border-slate-200 bg-white text-slate-400"
            }`}
          >
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${
              done ? "bg-emerald-500 text-white" : active ? "bg-navy-900 text-white" : "bg-slate-200 text-slate-500"
            }`}>
              {done ? <Check className="h-3 w-3" /> : active ? <Spinner className="h-3 w-3" /> : i + 1}
            </span>
            {item.label}
          </div>
        );
      })}
    </div>
  );
}

export default function IssueCertificate() {
  const { user } = useAuth();
  const wallet = useWallet();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    student_name: "",
    student_ref: "",
    course: "",
    issue_date: todayIso(),
    description: "",
  });
  const [file, setFile] = useState(null);
  const [localHash, setLocalHash] = useState("");
  const [hashing, setHashing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState(CHAIN_CONFIGURED ? "onchain" : "demo");
  const [step, setStep] = useState("idle");
  const [error, setError] = useState("");
  const [createdCert, setCreatedCert] = useState(null);
  const [pendingCert, setPendingCert] = useState(null);
  const [authorized, setAuthorized] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const busy = ["hashing", "uploading", "registering", "confirming"].includes(step);

  useEffect(() => {
    let active = true;
    if (wallet.address && CHAIN_CONFIGURED) {
      isAuthorizedIssuer(wallet.address).then((result) => {
        if (active) setAuthorized(result);
      });
    } else {
      setAuthorized(null);
    }
    return () => {
      active = false;
    };
  }, [wallet.address]);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const pickFile = async (selected) => {
    if (!selected) return;
    setError("");
    if (!selected.name.toLowerCase().endsWith(".pdf") && selected.type !== "application/pdf") {
      setError("Only PDF certificates can be uploaded.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError("The PDF is larger than the 10 MB limit.");
      return;
    }
    setFile(selected);
    setCreatedCert(null);
    setPendingCert(null);
    setHashing(true);
    try {
      setLocalHash(await sha256FileHex(selected));
    } catch {
      setLocalHash("");
    } finally {
      setHashing(false);
    }
  };

  const canSubmit = useMemo(() => {
    if (!form.student_name.trim() || !form.student_ref.trim() || !form.course.trim() || !form.issue_date || !file) return false;
    if (mode === "onchain") {
      if (!CHAIN_CONFIGURED) return false;
    }
    return true;
  }, [form, file, mode]);

  const onchainBlockedReason = useMemo(() => {
    if (mode !== "onchain") return "";
    if (!CHAIN_CONFIGURED) return "Blockchain is not configured on this deployment (VITE_CONTRACT_ADDRESS / VITE_RPC_URL). Switch to demo mode.";
    if (!wallet.address) return "Connect MetaMask to register the certificate fingerprint on-chain.";
    if (wallet.wrongNetwork) return `Switch MetaMask to ${networkLabel(wallet.expectedChainId)} before issuing.`;
    if (authorized === false) return "This wallet is not an authorized institution on the contract. Ask the contract owner to authorize it, or use demo mode.";
    return "";
  }, [mode, wallet.address, wallet.wrongNetwork, wallet.expectedChainId, authorized]);

  const completeOnChain = async (cert) => {
    setStep("registering");
    const { txHash } = await issueCertificateOnChain({
      certId: cert.cert_id,
      certHash: cert.file_sha256,
      metadataURI: cert.metadata_uri,
    });
    setStep("confirming");
    const confirmed = await api.confirmIssuance(cert.cert_id, txHash, wallet.address);
    return { ...confirmed, tx_hash: confirmed.tx_hash || txHash };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!canSubmit) {
      setError("Fill in every required field and attach the certificate PDF.");
      return;
    }
    if (onchainBlockedReason) {
      setError(onchainBlockedReason);
      return;
    }

    const fd = new FormData();
    fd.append("student_name", form.student_name.trim());
    fd.append("student_ref", form.student_ref.trim());
    fd.append("course", form.course.trim());
    fd.append("issue_date", form.issue_date);
    if (form.description.trim()) fd.append("description", form.description.trim());
    if (user.organization) fd.append("institution_name", user.organization);
    fd.append("registration_mode", mode);
    fd.append("file", file);

    try {
      setStep("uploading");
      const cert = await api.issueCertificate(fd);

      if (cert.chain_mode === "onchain" && cert.status === "pending") {
        setPendingCert(cert);
        try {
          const confirmed = await completeOnChain(cert);
          setCreatedCert(confirmed);
          setPendingCert(null);
          setStep("done");
          toast.success("Certificate issued and registered on-chain");
        } catch (chainErr) {
          setStep("idle");
          setError(
            `${chainErr.message} The certificate record was saved with status "pending" — you can retry the blockchain registration from this panel.`
          );
        }
      } else {
        setCreatedCert(cert);
        setStep("done");
        toast.success("Demo certificate created (labelled as a demo record)");
      }
    } catch (err) {
      setStep("idle");
      setError(err.message || "Could not issue the certificate");
    }
  };

  const retryOnChain = async () => {
    if (!pendingCert) return;
    if (onchainBlockedReason) {
      setError(onchainBlockedReason);
      return;
    }
    setError("");
    try {
      const confirmed = await completeOnChain(pendingCert);
      setCreatedCert(confirmed);
      setPendingCert(null);
      setStep("done");
      toast.success("Blockchain registration confirmed");
    } catch (err) {
      setStep("idle");
      setError(err.message || "Blockchain registration failed");
    }
  };

  const reset = () => {
    setForm({ student_name: "", student_ref: "", course: "", issue_date: todayIso(), description: "" });
    setFile(null);
    setLocalHash("");
    setCreatedCert(null);
    setPendingCert(null);
    setError("");
    setStep("idle");
  };

  if (step === "done" && createdCert) {
    const explorer = createdCert.tx_hash ? explorerTxUrl(wallet.chainId, createdCert.tx_hash) : null;
    return (
      <div className="mx-auto max-w-3xl">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-6 text-white">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/20">
              <BadgeCheck className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-extrabold">Certificate issued</h1>
            <p className="mt-1 text-sm text-emerald-50">
              {createdCert.chain_mode === "onchain"
                ? "The fingerprint is registered on the blockchain and the record is confirmed."
                : "Saved as a clearly-labelled demo record (not registered on-chain)."}
            </p>
          </div>

          <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto]">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Certificate ID</dt>
                <dd className="mono mt-0.5 text-lg font-bold text-navy-900">{createdCert.cert_id}</dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Holder</dt>
                  <dd className="mt-0.5 font-medium text-navy-900">{createdCert.student_name}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Issue date</dt>
                  <dd className="mt-0.5 font-medium text-navy-900">{createdCert.issue_date}</dd>
                </div>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Course</dt>
                <dd className="mt-0.5 font-medium text-navy-900">{createdCert.course}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">SHA-256 fingerprint</dt>
                <dd className="mono mt-0.5 break-all text-[12px] text-navy-900">{createdCert.file_sha256}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Transaction</dt>
                <dd className="mt-0.5">
                  {createdCert.tx_hash ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="mono break-all text-[12px]">{createdCert.tx_hash}</span>
                      {explorer && (
                        <a href={explorer} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">
                          Explorer <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </span>
                  ) : (
                    <span className="text-slate-500">No on-chain transaction — demo record</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <QrCodePanel value={createdCert.verify_url} size={164} />
              <p className="text-center text-xs text-slate-500">Scan to verify</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-100 px-6 py-5 sm:flex-row sm:justify-end">
            <button className="btn-ghost" onClick={reset}>
              <RefreshCw className="h-4 w-4" /> Issue another
            </button>
            <Link to="/institution/certificates" className="btn-ghost">
              View all certificates
            </Link>
            <button className="btn-primary" onClick={() => setDetailOpen(true)}>
              <FileText className="h-4 w-4" /> Certificate details
            </button>
          </div>
        </motion.div>
        <CertificateDetailModal cert={createdCert} open={detailOpen} onClose={() => setDetailOpen(false)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Institution dashboard</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">Issue a certificate</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload the certificate PDF. CertiChain computes its SHA-256 fingerprint, creates a unique ID and registers the
          hash on the smart contract — no PDF or personal data goes on-chain.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-navy-900">Certificate details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="student-name" className="label">Student name</label>
              <input id="student-name" className="input" placeholder="e.g. Aarav Sharma" value={form.student_name} onChange={update("student_name")} required disabled={busy} />
            </div>
            <div>
              <label htmlFor="student-ref" className="label">Student ID / reference</label>
              <input id="student-ref" className="input mono" placeholder="e.g. STU-2026-014" value={form.student_ref} onChange={update("student_ref")} required disabled={busy} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="course" className="label">Course or achievement</label>
              <input id="course" className="input" placeholder="e.g. B.Tech in Computer Science" value={form.course} onChange={update("course")} required disabled={busy} />
            </div>
            <div>
              <label htmlFor="issue-date" className="label">Issue date</label>
              <input id="issue-date" type="date" max={todayIso()} className="input" value={form.issue_date} onChange={update("issue_date")} required disabled={busy} />
            </div>
            <div>
              <label htmlFor="institution" className="label">Institution</label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="institution" className="input !pl-9 bg-slate-50" value={user.organization || user.name} disabled readOnly />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="description" className="label">
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea id="description" rows={2} className="input resize-none" placeholder="e.g. First Class with Distinction — CGPA 9.1" value={form.description} onChange={update("description")} maxLength={500} disabled={busy} />
            </div>
          </div>

          <h2 className="mt-7 font-display text-base font-bold text-navy-900">Certificate document</h2>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFile(e.dataTransfer.files?.[0]);
            }}
            className={`mt-3 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
              dragging ? "border-emerald-400 bg-emerald-50" : "border-slate-300 bg-slate-50/70"
            }`}
          >
            <UploadCloud className="h-8 w-8 text-navy-400" />
            <p className="mt-2 text-sm font-semibold text-navy-900">Drop the certificate PDF here</p>
            <p className="mt-0.5 text-xs text-slate-500">PDF only · max 10 MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <button type="button" className="btn-ghost mt-4" onClick={() => fileInputRef.current?.click()} disabled={busy}>
              <FileUp className="h-4 w-4" /> Choose PDF
            </button>
          </div>

          <AnimatePresence>
            {file && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 overflow-hidden"
              >
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">{file.name}</p>
                        <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setLocalHash("");
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                      aria-label="Remove file"
                      disabled={busy}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">SHA-256 fingerprint (computed in your browser)</p>
                    {hashing ? (
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><Spinner className="h-3 w-3" /> Hashing...</p>
                    ) : (
                      <p className="mono mt-1 break-all text-[12px] text-navy-900">{localHash || "Unavailable"}</p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-500">The server recomputes this fingerprint and rejects any mismatch.</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <div className={`card p-5 ${mode === "onchain" && wallet.address && authorized ? "border-emerald-300" : ""}`}>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
              <Link2 className="h-4 w-4 text-emerald-500" /> Registration mode
            </h2>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => setMode("onchain")}
                disabled={busy}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                  mode === "onchain" ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/15" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${mode === "onchain" ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-navy-900">Register on-chain (MetaMask)</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Real smart-contract transaction from your institution wallet.</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode("demo")}
                disabled={busy}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                  mode === "demo" ? "border-violet-400 bg-violet-50 ring-2 ring-violet-400/15" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${mode === "demo" ? "bg-violet-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                  <FlaskConical className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-navy-900">Demo record (not on-chain)</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Saved off-chain, clearly labelled as demo — shown as off-chain on verification.</span>
                </span>
              </button>
            </div>

            {mode === "onchain" && (
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  <span className="flex items-center gap-1.5 text-slate-500"><Wallet className="h-3.5 w-3.5" /> Wallet</span>
                  <span className="font-semibold text-navy-900">
                    {wallet.address ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}` : "Not connected"}
                  </span>
                </div>
                {wallet.address && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                    <span className="text-slate-500">Contract authorization</span>
                    {authorized === null ? (
                      <span className="text-slate-400">Checking...</span>
                    ) : authorized ? (
                      <span className="pill bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Authorized</span>
                    ) : (
                      <span className="pill bg-rose-50 text-rose-700 ring-1 ring-rose-200">Not authorized</span>
                    )}
                  </div>
                )}
                {!wallet.address && (
                  <button type="button" className="btn-ghost w-full !py-2 text-xs" onClick={() => wallet.connect().catch(() => {})}>
                    <Wallet className="h-3.5 w-3.5" /> Connect MetaMask
                  </button>
                )}
                {wallet.address && wallet.wrongNetwork && (
                  <button type="button" className="btn-ghost w-full !py-2 text-xs" onClick={() => wallet.switchNetwork().catch(() => {})}>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Switch to {networkLabel(wallet.expectedChainId)}
                  </button>
                )}
                {onchainBlockedReason && !busy && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">{onchainBlockedReason}</p>
                )}
              </div>
            )}
            {mode === "demo" && (
              <p className="mt-3 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">
                Demo records are stored off-chain in the demo registry and always labelled. Verification will report them as
                “demo record — not on-chain”.
              </p>
            )}
          </div>

          <div className="card p-5">
            <h2 className="font-display text-base font-bold text-navy-900">Before you submit</h2>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> The PDF is fingerprinted with SHA-256</li>
              <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Duplicate documents are rejected automatically</li>
              <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> Only authorized issuer wallets can write to the contract</li>
              <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> No PDF or personal data is written on-chain</li>
            </ul>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {pendingCert && (
                  <button type="button" className="btn-primary mt-3 w-full !py-2 text-xs" onClick={retryOnChain} disabled={busy}>
                    {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />} Retry blockchain registration
                  </button>
                )}
              </div>
            )}

            <button type="submit" className="btn-primary mt-4 w-full !py-3" disabled={busy || !canSubmit}>
              {busy ? <Spinner /> : <ShieldCheck className="h-4 w-4" />}
              {mode === "onchain" ? "Issue & register on-chain" : "Create demo certificate"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
            {busy && <StepTracker step={step} />}
          </div>
        </div>
      </form>
    </div>
  );
}
