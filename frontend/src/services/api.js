// Thin fetch wrapper around the CertiChain FastAPI backend.
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "certichain_token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = "GET", body, isForm = false, signal } = {}) {
  const headers = {};
  if (!isForm && body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    throw new ApiError("Cannot reach the CertiChain API. Is the backend running on port 8000?", 0);
  }

  const contentType = response.headers.get("content-type") || "";
  let data = null;
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else if (response.ok) {
    data = await response.text();
  }

  if (!response.ok) {
    let detail = data?.detail;
    if (Array.isArray(detail)) {
      detail = detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
    }
    throw new ApiError(detail || `Request failed with status ${response.status}`, response.status);
  }
  return data;
}

export const api = {
  health: () => request("/api/health"),
  stats: () => request("/api/stats"),
  demoAccounts: () => request("/api/auth/demo-accounts"),
  login: (email, password) => request("/api/auth/login", { method: "POST", body: { email, password } }),
  register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
  me: () => request("/api/auth/me"),

  listCertificates: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== "all") qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs}` : "";
    return request(`/api/certificates${suffix}`);
  },
  issueCertificate: (formData) => request("/api/certificates", { method: "POST", body: formData, isForm: true }),
  confirmIssuance: (certId, txHash, issuerAddress) =>
    request(`/api/certificates/${encodeURIComponent(certId)}/confirm`, {
      method: "POST",
      body: { tx_hash: txHash, issuer_address: issuerAddress },
    }),
  revokeCertificate: (certId, reason, txHash) =>
    request(`/api/certificates/${encodeURIComponent(certId)}/revoke`, {
      method: "POST",
      body: txHash ? { reason, tx_hash: txHash } : { reason },
    }),
  qrData: (certId) => request(`/api/certificates/${encodeURIComponent(certId)}/qr?format=json`),
  async downloadCertificate(certId) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${BASE}/api/certificates/${encodeURIComponent(certId)}/download`, { headers });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new ApiError(err.detail || `Download failed (${response.status})`, response.status);
    }
    return response.blob();
  },

  verifyById: (certId) => request(`/api/verify/${encodeURIComponent(certId)}`),
  verifyUpload: (file, certId) => {
    const form = new FormData();
    form.append("file", file);
    if (certId) form.append("cert_id", certId);
    return request("/api/verify/upload", { method: "POST", body: form, isForm: true });
  },

  aiStatus: () => request("/api/ai/status"),
  aiChat: (message, history) =>
    request("/api/ai/chat", { method: "POST", body: { message, history: history.slice(-10) } }),
};
