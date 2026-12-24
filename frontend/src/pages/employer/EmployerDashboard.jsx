import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, FileUp, History, RefreshCw, Search, ShieldCheck, UploadCloud, X } from "lucide-react";
import VerifyResultCard from "../../components/VerifyResultCard.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { Spinner } from "../../components/Spinner.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../services/api.js";
import { formatBytes, formatDateTime } from "../../utils/chainMeta.js";

const HISTORY_KEY = "certichain_recent_checks";

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

export default function EmployerDashboard() {
  const toast = useToast();
  const [certId, setCertId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [files, setFiles] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResults, setBulkResults] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [history, setHistory] = useState(loadHistory);
  const fileInputRef = useRef(null);
  const resultRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 12)));
  }, [history]);

  const remember = (res) => {
    const cert = res.certificate;
    const entry = {
      cert_id: res.checked_cert_id || cert?.cert_id || "—",
      status: res.status,
      headline: res.headline,
      holder: cert?.student_name || null,
      institution: cert?.institution_name || null,
      checked_at: res.checked_at,
    };
    setHistory((prev) => [entry, ...prev.filter((h) => h.cert_id !== entry.cert_id)].slice(0, 12));
  };

  const scrollToResult = () =>
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);

  const verifyId = async (raw) => {
    const id = (raw ?? certId).trim();
    if (!id) {
      setError("Enter a certificate ID first.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await api.verifyById(id);
      setResult(data);
      remember(data);
      scrollToResult();
    } catch (err) {
      setError(err.message || "Verification failed");
    } finally {
      setBusy(false);
    }
  };

  const pickFiles = (list) => {
    const pdfs = Array.from(list || []).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (!pdfs.length) {
      setError("Choose one or more PDF certificates.");
      return;
    }
    setError("");
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}-${f.size}`));
      return [...prev, ...pdfs.filter((f) => !existing.has(`${f.name}-${f.size}`))];
    });
  };

  const runBulk = async () => {
    if (!files.length) return;
    setBulkBusy(true);
    setBulkResults([]);
    setError("");
    const results = [];
    for (const file of files) {
      try {
        const res = await api.verifyUpload(file);
        results.push({ name: file.name, size: file.size, result: res, error: null });
        remember(res);
      } catch (err) {
        results.push({ name: file.name, size: file.size, result: null, error: err.message || "Upload failed" });
      }
      setBulkResults([...results]);
    }
    setBulkBusy(false);
    const verifiedCount = results.filter((r) => r.result?.verified).length;
    toast.info(`Checked ${results.length} document${results.length === 1 ? "" : "s"} · ${verifiedCount} verified on-chain`);
  };

  const clearBulk = () => {
    setFiles([]);
    setBulkResults([]);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Employer workspace</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">Verify candidate certificates</h1>
        <p className="mt-1 text-sm text-slate-600">
          Check a certificate ID or upload candidate PDFs. Every result comes from the registry record — never from metadata alone.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* By ID */}
        <div className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
            <Search className="h-4 w-4 text-emerald-500" /> Verify by certificate ID
          </h2>
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              verifyId();
            }}
          >
            <input
              className="input mono uppercase"
              placeholder="CC-2026-AB12CD"
              value={certId}
              onChange={(e) => setCertId(e.target.value)}
              spellCheck={false}
            />
            <button type="submit" className="btn-primary shrink-0" disabled={busy}>
              {busy ? <Spinner /> : <ShieldCheck className="h-4 w-4" />} Verify
            </button>
          </form>
          <p className="mt-3 text-xs text-slate-500">
            The result shows whether the ID exists, its current status, the issuer, the document fingerprint and the blockchain transaction hash.
          </p>
        </div>

        {/* Bulk upload */}
        <div className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
            <FileUp className="h-4 w-4 text-emerald-500" /> Bulk verify PDFs
          </h2>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFiles(e.dataTransfer.files);
            }}
            className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
              dragging ? "border-emerald-400 bg-emerald-50" : "border-slate-300 bg-slate-50/70"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-navy-400" />
            <p className="mt-2 text-sm font-semibold text-navy-900">Drop certificate PDFs here</p>
            <p className="text-xs text-slate-500">Each file is fingerprinted and matched against the registry</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(e) => pickFiles(e.target.files)}
            />
            <button type="button" className="btn-ghost mt-3 !py-2 text-xs" onClick={() => fileInputRef.current?.click()}>
              <FileUp className="h-3.5 w-3.5" /> Choose PDFs
            </button>
          </div>

          {files.length > 0 && (
            <div className="mt-3 space-y-2">
              {files.map((file) => (
                <div key={`${file.name}-${file.size}`} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  <span className="truncate font-medium text-navy-900">{file.name}</span>
                  <span className="shrink-0 text-slate-400">{formatBytes(file.size)}</span>
                  <button
                    onClick={() => setFiles((prev) => prev.filter((f) => f !== file))}
                    className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100"
                    aria-label="Remove"
                    disabled={bulkBusy}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <button className="btn-primary flex-1 !py-2 text-xs" onClick={runBulk} disabled={bulkBusy}>
                  {bulkBusy ? <Spinner className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  {bulkBusy ? "Verifying..." : `Verify ${files.length} file${files.length === 1 ? "" : "s"}`}
                </button>
                <button className="btn-ghost !py-2 text-xs" onClick={clearBulk} disabled={bulkBusy}>
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && <div className="card border-rose-200 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div ref={resultRef}>
        {result && (
          <div className="space-y-2">
            <h2 className="font-display text-base font-bold text-navy-900">Verification result</h2>
            <VerifyResultCard result={result} />
          </div>
        )}
      </div>

      {bulkResults.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-base font-bold text-navy-900">Bulk verification results</h2>
            <button
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
              onClick={() => setBulkResults([])}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {bulkResults.map((row) => (
              <div key={row.name} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium text-navy-900">{row.name}</span>
                {row.error ? (
                  <span className="pill bg-rose-50 text-rose-700 ring-1 ring-rose-200">Error: {row.error}</span>
                ) : (
                  <>
                    <span className="mono text-xs text-slate-500">{row.result.checked_cert_id || "—"}</span>
                    <span
                      className={`pill ${
                        row.result.status === "verified"
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                          : row.result.status === "revoked" || row.result.status === "demo_revoked"
                          ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
                          : row.result.status.startsWith("demo_")
                          ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                          : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      }`}
                    >
                      {row.result.headline}
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
            <History className="h-4 w-4 text-emerald-500" /> Recent checks
          </h2>
          {history.length > 0 && (
            <button
              className="text-xs font-semibold text-slate-400 hover:text-rose-600"
              onClick={() => setHistory([])}
            >
              Clear history
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No checks yet"
            description="Verifications you run here are kept on this device for quick re-checks."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((entry) => (
              <div key={`${entry.cert_id}-${entry.checked_at}`} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="mono truncate font-semibold text-navy-900">{entry.cert_id}</p>
                  <p className="truncate text-xs text-slate-500">
                    {entry.holder ? `${entry.holder} · ` : ""}
                    {entry.institution || "—"} · {formatDateTime(entry.checked_at)}
                  </p>
                </div>
                <span
                  className={`pill ${
                    entry.status === "verified"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : entry.status === "revoked" || entry.status === "demo_revoked"
                      ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
                      : entry.status.startsWith("demo_")
                      ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                      : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                  }`}
                >
                  {entry.headline}
                </span>
                <button
                  className="btn-ghost !px-2.5 !py-1.5 text-xs"
                  onClick={() => {
                    setCertId(entry.cert_id);
                    verifyId(entry.cert_id);
                  }}
                >
                  Re-check
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
