import { Link } from "react-router-dom";
import { Github, ShieldCheck } from "lucide-react";
import Logo from "./Logo.jsx";

export default function Footer() {
  return (
    <footer className="border-t border-navy-800 bg-navy-950 text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo dark />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Trust Every Certificate. Verify Every Achievement. Tamper-evident certificate registration, instant
            blockchain verification and institution-controlled revocation.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            SHA-256 fingerprints stored on an Ethereum-compatible chain
          </p>
        </div>
        <div>
          <h4 className="font-display text-sm font-bold text-white">Platform</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/verify" className="transition hover:text-emerald-400">Verify a certificate</Link></li>
            <li><Link to="/register" className="transition hover:text-emerald-400">Get started</Link></li>
            <li><Link to="/login" className="transition hover:text-emerald-400">Sign in</Link></li>
            <li><Link to="/assistant" className="transition hover:text-emerald-400">CertiChain AI</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display text-sm font-bold text-white">Resources</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <a href="http://localhost:8000/docs" target="_blank" rel="noreferrer" className="transition hover:text-emerald-400">
                API documentation
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="transition hover:text-emerald-400">How verification works</a>
            </li>
            <li>
              <a href="#security" className="transition hover:text-emerald-400">Blockchain security</a>
            </li>
            <li className="inline-flex items-center gap-1.5 text-slate-400">
              <Github className="h-3.5 w-3.5" /> Hackathon prototype
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-800 py-5">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} CertiChain. Built for a university hackathon.</p>
          <p>Demo records are always labelled and are never presented as blockchain-issued certificates.</p>
        </div>
      </div>
    </footer>
  );
}
