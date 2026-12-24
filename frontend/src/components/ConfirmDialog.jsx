import { useEffect, useState } from "react";
import Modal from "./Modal.jsx";
import { Spinner } from "./Spinner.jsx";

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  busy = false,
  requireReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Explain why this certificate is being revoked",
  children,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
    }
  }, [open]);

  const confirmClass =
    tone === "danger" ? "btn-danger" : tone === "dark" ? "btn-dark" : "btn-primary";

  const handleConfirm = () => {
    if (requireReason && reason.trim().length < 3) {
      setError("Please provide a short reason (at least 3 characters).");
      return;
    }
    onConfirm(requireReason ? reason.trim() : undefined);
  };

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title} subtitle={description} maxWidth="max-w-md">
      {children}
      {requireReason && (
        <div className="mt-4">
          <label className="label" htmlFor="confirm-reason">
            {reasonLabel}
          </label>
          <textarea
            id="confirm-reason"
            rows={3}
            className="input resize-none"
            placeholder={reasonPlaceholder}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError("");
            }}
            disabled={busy}
          />
          {error && <p className="mt-1.5 text-sm text-rose-600">{error}</p>}
        </div>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button className="btn-ghost" onClick={onClose} disabled={busy}>
          {cancelLabel}
        </button>
        <button className={confirmClass} onClick={handleConfirm} disabled={busy}>
          {busy && <Spinner />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
