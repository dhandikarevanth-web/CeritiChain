import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, ScanLine } from "lucide-react";
import Modal from "./Modal.jsx";
import { Spinner } from "./Spinner.jsx";
import { parseCertId } from "../utils/parseCertId.js";

const SCANNER_ID = "certichain-qr-reader";

export default function QrScannerModal({ open, onClose, onDetected }) {
  const [mode, setMode] = useState("camera");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load html5-qrcode only when the modal opens (keeps the initial bundle small).
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setError("");
    setStatus("Requesting camera access...");

    (async () => {
      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new mod.Html5Qrcode(SCANNER_ID, { verbose: false });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            const certId = parseCertId(decodedText);
            handleDetected(certId || decodedText, decodedText);
          },
          () => {}
        );
        if (!cancelled) setStatus("Point the camera at the certificate QR code");
      } catch (err) {
        if (!cancelled) {
          setError(
            "Camera unavailable. Allow camera permission, or switch to 'Upload QR image' below. " +
              (err?.message ? `(${err.message.split(".")[0]})` : "")
          );
          setStatus("");
        }
      }
    })();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  const handleDetected = (certId, raw) => {
    if (scannerRef.current) {
      scannerRef.current
        .stop()
        .then(() => scannerRef.current?.clear())
        .catch(() => {});
      scannerRef.current = null;
    }
    onDetected(certId, raw || certId);
    onClose();
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    setStatus("Reading QR code from image...");
    try {
      const mod = await import("html5-qrcode");
      const scanner = new mod.Html5Qrcode(SCANNER_ID, { verbose: false });
      scannerRef.current = scanner;
      const decoded = await scanner.scanFile(file, true);
      const certId = parseCertId(decoded);
      handleDetected(certId || decoded, decoded);
    } catch {
      setStatus("");
      setError("No readable QR code was found in that image. Try a clearer screenshot or enter the certificate ID manually.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan certificate QR code"
      subtitle="Use your camera or upload a photo/screenshot of the QR code"
      maxWidth="max-w-md"
    >
      <div className="mb-4 flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        <button
          onClick={() => {
            setMode("camera");
            setError("");
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 transition ${
            mode === "camera" ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
          }`}
        >
          <Camera className="h-4 w-4" /> Camera
        </button>
        <button
          onClick={() => {
            setMode("file");
            setError("");
            setStatus("");
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 transition ${
            mode === "file" ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
          }`}
        >
          <ImageUp className="h-4 w-4" /> Upload QR image
        </button>
      </div>

      <div className={mode === "camera" ? "block" : "hidden"}>
        <div id={SCANNER_ID} className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-950" />
      </div>

      {mode === "file" && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <ScanLine className="mx-auto mb-3 h-8 w-8 text-navy-400" />
          <p className="text-sm text-slate-600">Upload a screenshot or photo of the certificate's QR code.</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button className="btn-primary mt-4" onClick={() => fileInputRef.current?.click()}>
            <ImageUp className="h-4 w-4" /> Choose image
          </button>
        </div>
      )}

      {status && !error && (
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-slate-500">
          {mode === "camera" && <Spinner className="h-4 w-4 text-emerald-500" />}
          {status}
        </p>
      )}
      {error && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{error}</p>}
    </Modal>
  );
}
