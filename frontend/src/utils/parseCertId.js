// Extracts a certificate ID from a scanned QR payload or free text.
export function parseCertId(input) {
  if (!input) return null;
  const text = String(input).trim();
  try {
    if (text.includes("://") || text.startsWith("/")) {
      const url = new URL(text, window.location.origin);
      const fromQuery = url.searchParams.get("id") || url.searchParams.get("cert_id");
      if (fromQuery) return fromQuery.trim().toUpperCase();
      const segments = url.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last && /^CC-/i.test(last)) return last.toUpperCase();
    }
  } catch {
    // fall through to plain-text matching
  }
  const match = text.match(/CC-[A-Z0-9-]+/i);
  if (match) return match[0].toUpperCase();
  return null;
}
