import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  Building2,
  CheckCircle2,
  Database,
  FileKey2,
  Fingerprint,
  GraduationCap,
  Lock,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import PublicHeader from "../components/PublicHeader.jsx";
import Footer from "../components/Footer.jsx";
import QrCodePanel from "../components/QrCodePanel.jsx";
import useHealth from "../hooks/useHealth.js";
import { api } from "../services/api.js";
import { shortenHash } from "../services/hash.js";
import { networkLabel } from "../utils/chainMeta.js";

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.5 },
};

const STEPS = [
  {
    icon: Building2,
    title: "Institution is authorized",
    text: "The contract owner approves each institution wallet, so only verified issuers can write to the registry.",
  },
  {
    icon: Fingerprint,
    title: "Certificate is fingerprinted",
    text: "The PDF is hashed with SHA-256 in the browser and on the server — change one byte and the fingerprint changes.",
  },
  {
    icon: FileKey2,
    title: "Hash is registered on-chain",
    text: "The issuer's wallet writes the certificate ID, hash and metadata URI to the smart contract. No PDF, no personal data.",
  },
  {
    icon: ScanLine,
    title: "Anyone verifies in seconds",
    text: "Scan the QR code, paste the ID or upload the PDF. The result is read straight from the blockchain record.",
  },
];

const FEATURES = [
  {
    icon: Fingerprint,
    title: "Tamper-evident SHA-256 hashing",
    text: "Every document gets a unique cryptographic fingerprint. Any modification makes verification fail instantly.",
  },
  {
    icon: BadgeCheck,
    title: "Instant public verification",
    text: "A dedicated verification page with clear GREEN, ORANGE and RED outcomes — no account required.",
  },
  {
    icon: QrCode,
    title: "QR codes on every certificate",
    text: "Each certificate carries a scannable QR code that opens verification with the certificate ID pre-filled.",
  },
  {
    icon: Ban,
    title: "Institution-controlled revocation",
    text: "Issuers can revoke fraudulent or incorrect certificates on-chain. Revocation is permanent and publicly visible.",
  },
  {
    icon: Workflow,
    title: "Role-based dashboards",
    text: "Separate workspaces for institutions, students and employers — protected routes and clear permissions.",
  },
  {
    icon: Sparkles,
    title: "CertiChain AI assistant",
    text: "Explains results, transactions and issuance steps in plain language — while verification stays deterministic.",
  },
];

const ONCHAIN = [
  "Certificate ID",
  "SHA-256 document fingerprint",
  "Issuing wallet address",
  "Issue & revocation timestamps",
  "Revocation flag and reason",
  "Metadata URI (IPFS CID)",
];

const OFFCHAIN = [
  "Certificate PDF file",
  "Student name and reference",
  "Course and description",
  "Institution display name",
  "Account credentials (hashed)",
  "Search and filter indexes",
];

export default function Landing() {
  const { health } = useHealth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
  }, []);

  const chainOnline = Boolean(health?.chain?.configured && health?.rpc_reachable);
  const statCards = [
    { label: "Certificates registered", value: stats ? stats.total_certificates : "—", icon: AwardIcon },
    { label: "Institutions", value: stats ? stats.institutions : "—", icon: Building2 },
    { label: "Active certificates", value: stats ? stats.active_certificates : "—", icon: CheckCircle2 },
    { label: "Revoked flagged", value: stats ? stats.revoked_certificates : "—", icon: Ban },
  ];

  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />

      {/* ---------------------------------------------------------------- HERO */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 bg-grid-navy bg-[size:44px_44px] opacity-70" />
        <div className="pointer-events-none absolute -left-40 top-0 h-[480px] w-[480px] rounded-full bg-emerald-500/20 blur-[120px]" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-[420px] w-[420px] rounded-full bg-navy-500/30 blur-[120px]" />

        <div className="container-page relative grid items-center gap-14 py-16 lg:grid-cols-2 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Blockchain-verified credentials
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Trust Every Certificate.
              <span className="mt-1 block bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Verify Every Achievement.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              CertiChain turns certificates into tamper-evident blockchain records. Institutions issue and revoke,
              students hold their achievements, and employers verify authenticity in seconds — with a SHA-256
              fingerprint stored on-chain.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary !px-5 !py-3 text-base shadow-glow">
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/verify"
                className="btn !px-5 !py-3 text-base border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
              >
                <ScanLine className="h-4 w-4" /> Verify Certificate
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-emerald-400" /> No PDFs on-chain</span>
              <span className="inline-flex items-center gap-1.5"><Fingerprint className="h-3.5 w-3.5 text-emerald-400" /> SHA-256 fingerprints</span>
              <span className="inline-flex items-center gap-1.5"><QrCode className="h-3.5 w-3.5 text-emerald-400" /> QR + wallet ready</span>
            </div>
          </motion.div>

          {/* Certificate preview mock */}
          <motion.div
            initial={{ opacity: 0, y: 28, rotate: -1.5 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-emerald-400/20 via-transparent to-white/10 blur-2xl" />
            <div className="relative rounded-3xl border border-white/15 bg-white p-6 text-navy-900 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Certificate of achievement</p>
                  <p className="mt-2 font-display text-2xl font-extrabold leading-tight">Aarav Sharma</p>
                  <p className="mt-1 text-sm text-slate-600">B.Tech in Computer Science</p>
                  <p className="text-xs text-slate-500">Northbridge University · May 20, 2026</p>
                </div>
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-navy-900">
                  <ShieldCheck className="h-6 w-6 text-emerald-400" />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <BadgeCheck className="h-5 w-5 text-emerald-600" />
                <div className="flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Verified and valid</p>
                  <p className="text-[11px] text-emerald-800/70">Fingerprint matches the on-chain record</p>
                </div>
                <span className="pill bg-emerald-500 text-white">GREEN</span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Certificate ID</p>
                  <p className="mono text-sm font-semibold">CC-2026-8F3K2Q</p>
                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">SHA-256 fingerprint</p>
                  <p className="mono text-[11px] text-slate-600">0x7f3a9c...e2b41d</p>
                </div>
                <QrCodePanel value={`${typeof window !== "undefined" ? window.location.origin : ""}/verify?id=CC-2026-8F3K2Q`} size={84} />
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-3 -top-5 hidden rounded-2xl border border-emerald-400/30 bg-navy-900/90 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur sm:block"
            >
              <p className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Registered on-chain
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">block #5,412,880 · tx 0x9c2e...</p>
            </motion.div>
            <motion.div
              animate={{ y: [0, 7, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
              className="absolute -bottom-5 -left-3 hidden rounded-2xl border border-white/15 bg-white px-3.5 py-2.5 text-xs text-navy-900 shadow-xl sm:block"
            >
              <p className="flex items-center gap-1.5 font-semibold">
                <Fingerprint className="h-3.5 w-3.5 text-emerald-500" /> SHA-256 matched
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">1 byte changed → verification fails</p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- STATS */}
      <section className="relative z-10 -mt-10 container-page">
        <div className="grid grid-cols-2 gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5 lg:grid-cols-4">
          {statCards.map((card) => (
            <div key={card.label} className="rounded-2xl bg-slate-50 px-4 py-4">
              <div className="flex items-center gap-2 text-slate-500">
                <card.icon className="h-4 w-4 text-emerald-500" />
                <span className="text-xs font-medium">{card.label}</span>
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-navy-900">{card.value}</p>
            </div>
          ))}
          <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-500 lg:col-span-4">
            <span className={`pill ${chainOnline ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-violet-50 text-violet-700 ring-1 ring-violet-200"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${chainOnline ? "bg-emerald-500" : "bg-violet-500"}`} />
              {chainOnline ? `Connected to ${networkLabel(health?.chain?.chain_id)}` : "Demo registry active — no blockchain configured"}
            </span>
            {chainOnline && health?.chain?.contract_address && (
              <span className="mono">Contract {shortenHash(health.chain.contract_address, 8, 6)}</span>
            )}
            {stats && stats.demo_certificates > 0 && (
              <span>Includes {stats.demo_certificates} clearly-labelled demo record{stats.demo_certificates === 1 ? "" : "s"}.</span>
            )}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- HOW IT WORKS */}
      <section id="how-it-works" className="container-page py-20 sm:py-24">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
          <span className="pill bg-navy-50 text-navy-700 ring-1 ring-navy-100">How it works</span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
            From PDF to proof in four steps
          </h2>
          <p className="mt-3 text-slate-600">
            Cryptography does the trust work: a unique fingerprint proves the document is unchanged, and the
            blockchain proves who registered it and when.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <motion.div
              key={step.title}
              {...fadeUp}
              transition={{ duration: 0.5, delay: index * 0.07 }}
              className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-soft"
            >
              <span className="absolute right-5 top-5 font-display text-3xl font-extrabold text-slate-100">0{index + 1}</span>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-900 text-emerald-400">
                <step.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-base font-bold text-navy-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- FEATURES */}
      <section id="features" className="bg-slate-50 py-20 sm:py-24">
        <div className="container-page">
          <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
            <span className="pill bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Platform features</span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
              Everything a trusted credential needs
            </h2>
            <p className="mt-3 text-slate-600">
              Built for institutions, students and employers — with security designed in from the start.
            </p>
          </motion.div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => (
              <motion.div
                key={feature.title}
                {...fadeUp}
                transition={{ duration: 0.5, delay: index * 0.05 }}
                className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-glow"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition group-hover:bg-emerald-500 group-hover:text-white">
                  <feature.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-base font-bold text-navy-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- SECURITY */}
      <section id="security" className="container-page py-20 sm:py-24">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <motion.div {...fadeUp}>
            <span className="pill bg-navy-50 text-navy-700 ring-1 ring-navy-100">Blockchain security</span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
              Privacy-aware by design: only fingerprints go on-chain
            </h2>
            <p className="mt-4 leading-relaxed text-slate-600">
              CertiChain separates what must be public and permanent from what must stay private. The smart contract
              stores a certificate ID and its SHA-256 fingerprint — enough for anyone to verify, without exposing
              the document or personal data.
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy-900 text-emerald-400">
                  <Fingerprint className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy-900">Why hashing proves integrity</p>
                  <p className="mt-1 text-sm text-slate-600">
                    SHA-256 produces a fixed 256-bit digest. The same PDF always yields the same digest; a changed
                    name, date or even a single space yields a completely different one.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy-900">Authorized issuers only</p>
                  <p className="mt-1 text-sm text-slate-600">
                    The contract checks <span className="mono text-xs">authorizedInstitutions[msg.sender]</span> before
                    every write, prevents duplicate IDs and duplicate hashes, and emits events for issuance and
                    revocation that anyone can audit.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0.1 }} className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-3xl bg-navy-950 p-6 text-white shadow-soft">
              <div className="flex items-center gap-2 text-emerald-400">
                <Lock className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider">On-chain</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                {ONCHAIN.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl border border-navy-800 bg-navy-900 px-3 py-2 text-xs text-slate-400">
                Immutable · publicly auditable · tamper-evident
              </p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
              <div className="flex items-center gap-2 text-navy-700">
                <Database className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider">Off-chain</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {OFFCHAIN.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-300" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Private database · access-controlled · never hashed into the chain
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- ROLES */}
      <section className="bg-slate-50 py-20 sm:py-24">
        <div className="container-page">
          <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
            <span className="pill bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Built for every role</span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
              One trusted registry, three focused workspaces
            </h2>
          </motion.div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Building2,
                role: "Institutions",
                points: ["Issue certificates with a PDF upload", "Register the SHA-256 hash on-chain", "Revoke certificates permanently"],
                to: "/register",
              },
              {
                icon: GraduationCap,
                role: "Students",
                points: ["See every certificate issued to you", "Download PDFs and show your QR code", "Check live verification status"],
                to: "/login",
              },
              {
                icon: ShieldCheck,
                role: "Employers",
                points: ["Verify by ID, PDF upload or QR scan", "See issuer, date and transaction hash", "Bulk-check candidate documents"],
                to: "/verify",
              },
            ].map((item, index) => (
              <motion.div
                key={item.role}
                {...fadeUp}
                transition={{ duration: 0.5, delay: index * 0.07 }}
                className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-soft"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-900 text-emerald-400">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold text-navy-900">{item.role}</h3>
                <ul className="mt-3 flex-1 space-y-2 text-sm text-slate-600">
                  {item.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link to={item.to} className="btn-ghost mt-5 w-full">
                  Get started <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="container-page pb-20">
        <motion.div
          {...fadeUp}
          className="relative overflow-hidden rounded-[2rem] bg-navy-950 px-6 py-14 text-center text-white shadow-soft sm:px-12"
        >
          <div className="absolute inset-0 bg-grid-navy bg-[size:36px_36px] opacity-60" />
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-emerald-500/25 blur-[100px]" />
          <div className="relative">
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Ready to verify a certificate?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-300">
              Try the public verification page with a certificate ID, a PDF upload or a QR scan — no account needed.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/verify" className="btn-primary !px-5 !py-3 text-base shadow-glow">
                <ScanLine className="h-4 w-4" /> Verify Certificate
              </Link>
              <Link to="/assistant" className="btn border border-white/20 bg-white/10 !px-5 !py-3 text-base text-white backdrop-blur hover:bg-white/20">
                <Sparkles className="h-4 w-4" /> Ask CertiChain AI
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}

function AwardIcon(props) {
  return <BadgeCheck {...props} />;
}
