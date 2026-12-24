// Browser-side SHA-256 fingerprinting via WebCrypto (works on localhost/https).
export async function sha256FileHex(file) {
  if (!window.crypto?.subtle) {
    throw new Error("WebCrypto is unavailable in this browser context (use https or localhost)");
  }
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return (
    "0x" +
    Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function shortenHash(hash, head = 10, tail = 6) {
  if (!hash) return "";
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}...${hash.slice(-tail)}`;
}
