import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, FlaskConical, GraduationCap, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import Logo from "../components/Logo.jsx";
import { Spinner } from "../components/Spinner.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { api } from "../services/api.js";
import { ROLE_HOME } from "../utils/chainMeta.js";

const ROLE_ICON = { institution: Building2, student: GraduationCap, employer: ShieldCheck };

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(null);
  const [demoBusy, setDemoBusy] = useState("");

  useEffect(() => {
    if (user) navigate(ROLE_HOME[user.role] || "/", { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    api
      .demoAccounts()
      .then((data) => setDemo(data))
      .catch(() => setDemo(null));
  }, []);

  const finishLogin = (loggedIn) => {
    const target = location.state?.from || ROLE_HOME[loggedIn.role] || "/";
    navigate(target, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const loggedIn = await login(email.trim(), password);
      toast.success(`Welcome back, ${loggedIn.name.split(" ")[0]}`);
      finishLogin(loggedIn);
    } catch (err) {
      setError(err.message || "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (account) => {
    setDemoBusy(account.email);
    setError("");
    try {
      const loggedIn = await login(account.email, demo.password);
      toast.success(`Signed in as ${account.role} (demo account)`);
      finishLogin(loggedIn);
    } catch (err) {
      setError(err.message || "Demo sign in failed. Is the backend running with DEMO_MODE=true?");
    } finally {
      setDemoBusy("");
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid-navy bg-[size:40px_40px] opacity-60" />
        <div className="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-emerald-500/25 blur-[110px]" />
        <div className="relative">
          <Link to="/">
            <Logo dark />
          </Link>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            Trust Every Certificate. <span className="text-emerald-400">Verify Every Achievement.</span>
          </h1>
          <ul className="mt-8 space-y-3.5 text-sm text-slate-300">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              Tamper-evident SHA-256 fingerprints stored on-chain
            </li>
            <li className="flex items-start gap-3">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              Students hold certificates they can share and verify anywhere
            </li>
            <li className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              Institutions issue and revoke from one secure workspace
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Hackathon prototype · Demo records are always labelled.</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden">
            <Link to="/"><Logo /></Link>
          </div>
          <h2 className="mt-6 font-display text-2xl font-extrabold text-navy-900 lg:mt-0">Sign in to CertiChain</h2>
          <p className="mt-1.5 text-sm text-slate-600">Use your account or one of the demo roles below.</p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" className="input" placeholder="you@institution.edu" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input id="password" type="password" className="input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
            {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            <button type="submit" className="btn-primary w-full !py-3" disabled={busy}>
              {busy ? <Spinner /> : <KeyRound className="h-4 w-4" />} Sign in
            </button>
          </form>

          {demo?.demo_mode && demo.accounts?.length > 0 && (
            <div className="mt-7 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-violet-900">
                <FlaskConical className="h-4 w-4" /> Demo accounts
              </p>
              <p className="mt-1 text-xs text-violet-900/70">
                One-tap sign in for judging or local demos. Password for all: <span className="mono font-semibold">{demo.password}</span>
              </p>
              <div className="mt-3 space-y-2">
                {demo.accounts.map((account) => {
                  const Icon = ROLE_ICON[account.role] || UserRound;
                  return (
                    <button
                      key={account.email}
                      onClick={() => quickLogin(account)}
                      disabled={Boolean(demoBusy)}
                      className="flex w-full items-center gap-3 rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-left text-sm transition hover:border-violet-400 disabled:opacity-60"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700">
                        {demoBusy === account.email ? <Spinner className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold capitalize text-navy-900">
                          {account.role}
                          {account.organization ? <span className="font-normal text-slate-500"> · {account.organization}</span> : null}
                        </span>
                        <span className="block truncate text-xs text-slate-500">{account.email}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-slate-600">
            New to CertiChain?{" "}
            <Link to="/register" className="font-semibold text-emerald-600 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
