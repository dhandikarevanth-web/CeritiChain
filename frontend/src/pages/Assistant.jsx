import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Bot, Send, ShieldCheck, Sparkles, UserRound, WifiOff } from "lucide-react";
import PublicHeader from "../components/PublicHeader.jsx";
import Footer from "../components/Footer.jsx";
import { Spinner } from "../components/Spinner.jsx";
import { api } from "../services/api.js";

const SUGGESTIONS = [
  "How does certificate verification work?",
  "What does a GREEN verification result mean?",
  "Why was my certificate revoked (ORANGE)?",
  "How do I issue a certificate as an institution?",
  "What data is stored on-chain and what stays off-chain?",
  "Explain SHA-256 hashing in plain terms",
];

const WELCOME = {
  role: "assistant",
  content:
    "Hi, I'm CertiChain AI. I can explain how verification works, what each result colour means, how institutions issue and revoke certificates, what a transaction hash is, and how the blockchain keeps certificates tamper-evident.\n\nI don't decide verification myself — that's done deterministically on the Verify page. Ask me anything about the platform.",
  source: "welcome",
};

export default function Assistant() {
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    api.aiStatus().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const send = async (raw) => {
    const text = (raw ?? input).trim();
    if (!text || sending) return;
    const history = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setSending(true);
    setError("");
    try {
      const res = await api.aiChat(text, history);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.reply, source: res.source, error: res.error || null, model: res.model },
      ]);
    } catch (err) {
      setError(err.message || "Could not reach the assistant");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "I could not reach the assistant service. Check that the backend is running and try again — or use the Verify page, which does not depend on the AI assistant.",
          source: "error",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicHeader />

      <main className="container-page flex-1 py-8 sm:py-10">
        <div className="mx-auto flex max-w-3xl flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">
                <Sparkles className="h-6 w-6 text-emerald-500" /> CertiChain AI
              </h1>
              <p className="mt-1 text-sm text-slate-600">Plain-language answers about verification, issuance and blockchain records.</p>
            </div>
            {status && (
              <span
                className={`pill ${
                  status.configured
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                }`}
              >
                {status.configured ? <Bot className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {status.configured ? `Gemini · ${status.model}` : "Offline guide (no AI key configured)"}
              </span>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p>
              The assistant explains CertiChain — it never verifies a certificate and never invents transaction hashes
              or results. Authenticity is always decided by the blockchain record on the{" "}
              <a href="/verify" className="font-semibold underline">Verify page</a>.
            </p>
          </div>

          <div className="card mt-5 flex min-h-[480px] flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
              {messages.map((message, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {message.role === "assistant" && (
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-navy-900 text-emerald-400">
                      <Bot className="h-4 w-4" />
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      message.role === "user"
                        ? "rounded-tr-md bg-emerald-500 text-white"
                        : "rounded-tl-md border border-slate-200 bg-slate-50 text-navy-900"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.error && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {message.error}
                      </p>
                    )}
                    {message.role === "assistant" && message.source && message.source !== "welcome" && (
                      <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {message.source === "gemini" ? `Gemini${message.model ? ` · ${message.model}` : ""}` : "Offline guide"}
                      </p>
                    )}
                  </div>
                  {message.role === "user" && (
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-navy-900 text-emerald-400">
                      <UserRound className="h-4 w-4" />
                    </span>
                  )}
                </motion.div>
              ))}
              {sending && (
                <div className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-navy-900 text-emerald-400">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                    <Spinner className="h-3.5 w-3.5 text-emerald-500" /> Thinking...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {messages.length <= 1 && (
              <div className="border-t border-slate-100 px-4 py-4 sm:px-6">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Suggested questions</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => send(suggestion)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-800 transition hover:border-emerald-300 hover:bg-emerald-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && <p className="px-4 pb-2 text-xs text-rose-600 sm:px-6">{error}</p>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-3 sm:px-4"
            >
              <input
                className="input !rounded-2xl"
                placeholder="Ask about verification, hashing, revocation..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                maxLength={4000}
              />
              <button type="submit" className="btn-primary !rounded-2xl !px-4" disabled={sending || !input.trim()}>
                {sending ? <Spinner /> : <Send className="h-4 w-4" />}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
