import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Spinner } from "./Spinner.jsx";

export default function QrCodePanel({ value, size = 180, className = "" }) {
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!value) return undefined;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0b1f3a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setError("");
        }
      })
      .catch(() => {
        if (active) setError("Could not generate the QR code");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (error) return <p className="text-sm text-rose-600">{error}</p>;
  if (!dataUrl) {
    return (
      <div className="grid place-items-center rounded-xl bg-slate-50" style={{ width: size, height: size }}>
        <Spinner className="h-5 w-5 text-slate-400" />
      </div>
    );
  }
  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt="Certificate verification QR code"
      className={`rounded-xl border border-slate-200 bg-white p-2 ${className}`}
    />
  );
}
