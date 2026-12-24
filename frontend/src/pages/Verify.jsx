import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Ban,
  CheckCircle2,
  FileUp,
  FlaskConical,
  QrCode,
  ScanSearch,
  Search,
  ShieldQuestion,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import PublicHeader from "../components/PublicHeader.jsx";
import Footer from "../components/Footer.jsx";
import VerifyResultCard from "../components/VerifyResultCard.jsx";
import QrScannerModal from "../components/QrScannerModal.jsx";
import { Spinner } from "../components/Spinner.jsx";
import { api } from "../services/api.js";
import { sha256FileHex } from "../services/hash.js";
import { useToast } from "../context/ToastContext.jsx";
import { formatBytes } from "../utils/chainMeta.js";

const TABS = [
  { id: "id", label: "Certificate ID", icon: Search },
  { id: "upload", label: "Upload PDF", icon: FileUp },
  { id: "qr", label: "Scan QR", icon: QrCode },
];

const EXAMPLES = [
  { id: "CC-DEMO-0001", hint: "demo · valid" },
  { id: "CC-DEMO-0002", hint: "demo · revoked" },
  { id: "CC-DEMO-9999", hint: "not found" },
];

export default function Verify() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const [tab, setTab] = useState("id");
  const [certId, setCertId] = useState(params.get("id") || "");
  const [file, setFile] = useState(null);
  const [fileHash, setFileHash] = useState("");
  const [hashing, setHashing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);
  const resultRef = useRef(null);

  const scrollToResult = () => {
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const verifyId = useCallback(
    async (rawId) => {
      const id = (rawId ?? certId).trim();
      if (!id) {
        setError("Enter a certificate ID to verify.");
        return;
      }
      setBusy(true);
      setError("");
      setResult(null);
      try {
        const data = await api.verifyById(id);
        setResult(data);
        scrollToResult();
      } catch (err) {
        setError(err.message || "Verification request failed");
        toast.error(err.message || "Verification request failed");
      } finally {
        setBusy(false);
      }
    },
    [certId, toast]
  );

  // Auto-verify when arriving from a QR link or verification URL (?id=CC-...).
  useEffect(() => {
    const id = params.get("id");
    if (id) {
      setCertId(id);
      setTab("id");
      verifyId(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickFile = async (selected) => {
    if (!selected) return;
    setError("");
    if (selected.type && selected.type !== "application/pdf" && !selected.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF certificate files can be verified.");
      return;
    }
    setFile(selected);
    setResult(null);
    setHashing(true);
    try {
      setFileHash(await sha256FileHex(selected));
    } catch {
      setFileHash("");
    } finally {
      setHashing(false);
    }
  };

  const verifyUpload = async () => {
    if (!file) {
      setError("Choose the certificate PDF first.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await api.verifyUpload(file, certId.trim() || undefined);
      setResult(data);
      scrollToResult();
    } catch (err) {
      setError(err.message || "Verification upload failed");
      toast.error(err.message || "Verification upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleQrDetected = (detected, raw) => {
    setTab("id");
    setCertId(detected);
    setParams({ id: detected }, { replace: true });
    if (!/^CC-/i.test(detected)) {
      setError(`The QR code contained "${raw}", which is not a CertiChain certificate ID or verification link.`);
      return;
    }
    verifyId(detected);
  };

  const clearFile = () => {
    setFile(null);
    setFileHash("");
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicHeader />

      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white">
          <div className="container-page py-10 sm:py-14">
            <div className="mx-auto max-w-3xl text-center">
              <span className="pill bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <ShieldQuestion className="h-3.5 w-3.5" /> Public certificate verification
              </span>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
                Verify a certificate in seconds
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-slate-600">
                Enter the certificate ID, upload the PDF so its SHA-256 fingerprint can be checked against the
                blockchain record, or scan the QR code. The result is read deterministically — never guessed by AI.
              </p>
            </div>
          </div>
        </section>

        <section className="container-page -mt-2 py-8 sm:py-10">
          <div className="mx-auto max-w-3xl">
            <div className="card p-5 sm:p-7">
              <div className="flex rounded-2xl bg-slate-100 p-1">
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      setError("");
                      if (item.id === "qr") setScannerOpen(true);
                    }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      tab === item.id ? "bg-white text-navy-900 shadow-sm" : "text-slate-500 hover:text-navy-800"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="sm:hidden">{item.id === "id" ? "ID" : item.id === "upload" ? "PDF" : "QR"}</span>
                  </button>
                ))}
              </div>

              {tab === "id" && (
                <form
                  className="mt-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    verifyId();
                  }}
                >
                  <label htmlFor="cert-id" className="label">
                    Certificate ID
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="cert-id"
                      className="input mono !text-base uppercase"
                      placeholder="e.g. CC-2026-AB12CD"
                      value={certId}
                      onChange={(e) => setCertId(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button type="submit" className="btn-primary shrink-0 !px-5" disabled={busy}>
                      {busy ? <Spinner /> : <Search className="h-4 w-4" />} Verify certificate
                    </button>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><FlaskConical className="h-3.5 w-3.5 text-violet-500" /> Try demo records:</span>
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          setCertId(ex.id);
                          setParams({ id: ex.id }, { replace: true });
                          verifyId(ex.id);
                        }}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                      >
                        <span className="mono">{ex.id}</span> <span className="text-slate-400">· {ex.hint}</span>
                      </button>
                    ))}
                  </div>
                </form>
              )}

              {tab === "upload" && (
                <div className="mt-6">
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
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
                      dragging ? "border-emerald-400 bg-emerald-50" : "border-slate-300 bg-slate-50/70"
                    }`}
                  >
                    <UploadCloud className="h-9 w-9 text-navy-400" />
                    <p className="mt-3 text-sm font-semibold text-navy-900">Drop the certificate PDF here</p>
                    <p className="mt-1 text-xs text-slate-500">or choose a file from your device (max 10 MB)</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => pickFile(e.target.files?.[0])}
                    />
                    <button type="button" className="btn-ghost mt-4" onClick={() => fileInputRef.current?.click()}>
                      <FileUp className="h-4 w-4" /> Choose PDF
                    </button>
                  </div>

                  {file && (
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">{file.name}</p>
                          <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                        </div>
                        <button onClick={clearFile} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Remove file">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">SHA-256 fingerprint computed in your browser</p>
                        {hashing ? (
                          <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><Spinner className="h-3 w-3" /> Hashing...</p>
                        ) : (
                          <p className="mono mt-1 break-all text-[12px] text-navy-900">{fileHash || "Unavailable in this browser"}</p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-4">
                    <label htmlFor="optional-cert-id" className="label">
                      Certificate ID <span className="font-normal text-slate-400">(optional — helps detect a document swapped from another certificate)</span>
                    </label>
                    <input
                      id="optional-cert-id"
                      className="input mono uppercase"
                      placeholder="CC-2026-AB12CD"
                      value={certId}
                      onChange={(e) => setCertId(e.target.value)}
                    />
                  </div>

                  <button type="button" className="btn-primary mt-5 w-full" onClick={verifyUpload} disabled={busy || !file}>
                    {busy ? <Spinner /> : <ScanSearch className="h-4 w-4" />} Verify PDF fingerprint
                  </button>
                </div>
              )}

              {tab === "qr" && (
                <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                  <QrCode className="h-10 w-10 text-navy-400" />
                  <div>
                    <p className="text-sm font-semibold text-navy-900">Scan the certificate QR code</p>
                    <p className="mt-1 text-xs text-slate-500">Use your camera or upload an image of the QR code.</p>
                  </div>
                  <button className="btn-primary" onClick={() => setScannerOpen(true)}>
                    <QrCode className="h-4 w-4" /> Open QR scanner
                  </button>
                </div>
              )}

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {busy && !result && (
              <p className="mt-5 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Spinner className="h-4 w-4 text-emerald-500" /> Checking the blockchain record...
              </p>
            )}

            <div ref={resultRef} className="mt-6 scroll-mt-24">
              {result && <VerifyResultCard result={result} />}
            </div>

            {/* Legend */}
            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> GREEN · Verified and valid
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-900/70">
                  ID exists, issuer is authorized and the document fingerprint matches the on-chain hash.
                </p>
              </div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-orange-700">
                  <Ban className="h-4 w-4" /> ORANGE · Revoked
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-orange-900/70">
                  The certificate was genuinely issued but has been revoked by the institution. Do not accept it.
                </p>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-rose-700">
                  <XCircle className="h-4 w-4" /> RED · Invalid or not found
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-rose-900/70">
                  No such certificate is registered, or the uploaded PDF has been altered or belongs elsewhere.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <QrScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} onDetected={handleQrDetected} />
      <Footer />
    </div>
  );
}
