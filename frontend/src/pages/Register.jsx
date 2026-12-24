import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, GraduationCap, Building2, ShieldCheck, UserPlus } from "lucide-react";
import Logo from "../components/Logo.jsx";
import { Spinner } from "../components/Spinner.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { ROLE_HOME } from "../utils/chainMeta.js";

const ROLES = [
  { id: "institution", title: "Institution", text: "Issue, view and revoke certificates", Icon: Building2 },
  { id: "student", title: "Student", text: "Access the certificates issued to you", Icon: GraduationCap },
  { id: "employer", title: "Employer", text: "Verify certificates and keep a check history", Icon: ShieldCheck },
];

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [role, setRole] = useState("institution");
  const [form, setForm] = useState({ name: "", email: "", password: "", organization: "", student_ref: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) navigate(ROLE_HOME[user.role] || "/", { replace: true });
  }, [user, navigate]);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (role === "institution" && !form.organization.trim()) {
      setError("Institutions must enter their organization name.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        email: form.email.trim(),
        password: form.password,
        name: form.name.trim(),
        role,
        organization: role === "institution" || role === "employer" ? form.organization.trim() || null : null,
        student_ref: role === "student" ? form.student_ref.trim() || null : null,
      };
      const created = await register(payload);
      toast.success("Account created — welcome to CertiChain");
      navigate(ROLE_HOME[created.role] || "/", { replace: true });
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid-navy bg-[size:40px_40px] opacity-60" />
        <div className="pointer-events-none absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-emerald-500/25 blur-[110px]" />
        <div className="relative">
          <Link to="/"><Logo dark /></Link>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            Join the registry that makes credentials <span className="text-emerald-400">verifiable by anyone.</span>
          </h1>
          <ul className="mt-8 space-y-3.5 text-sm text-slate-300">
            <li className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> Pick your role and get a workspace tailored to it</li>
            <li className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> Connect MetaMask to register fingerprints on-chain</li>
            <li className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> No blockchain handy? Demo mode is clearly labelled</li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Hackathon prototype · No private keys or sensitive student data on-chain.</p>
      </div>

      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden"><Link to="/"><Logo /></Link></div>
          <h2 className="mt-6 font-display text-2xl font-extrabold text-navy-900 lg:mt-0">Create your account</h2>
          <p className="mt-1.5 text-sm text-slate-600">Select how you will use CertiChain.</p>

          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            {ROLES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  role === item.id
                    ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <item.Icon className={`h-5 w-5 ${role === item.id ? "text-emerald-600" : "text-slate-400"}`} />
                <p className="mt-2 text-sm font-bold text-navy-900">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{item.text}</p>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="name" className="label">Full name</label>
              <input id="name" className="input" placeholder="e.g. Ananya Rao" value={form.name} onChange={update("name")} required />
            </div>
            <div>
              <label htmlFor="reg-email" className="label">Email</label>
              <input id="reg-email" type="email" className="input" placeholder="you@institution.edu" value={form.email} onChange={update("email")} required />
            </div>
            <div>
              <label htmlFor="reg-password" className="label">Password</label>
              <input id="reg-password" type="password" className="input" placeholder="At least 6 characters" value={form.password} onChange={update("password")} required />
            </div>
            {(role === "institution" || role === "employer") && (
              <div>
                <label htmlFor="organization" className="label">
                  {role === "institution" ? "Institution name" : "Organization (optional)"}
                </label>
                <input id="organization" className="input" placeholder={role === "institution" ? "e.g. Northbridge University" : "e.g. Helix Labs"} value={form.organization} onChange={update("organization")} required={role === "institution"} />
              </div>
            )}
            {role === "student" && (
              <div>
                <label htmlFor="student-ref" className="label">
                  Student reference <span className="font-normal text-slate-400">(issued by your institution, e.g. STU-2026-014)</span>
                </label>
                <input id="student-ref" className="input mono" placeholder="STU-2026-014" value={form.student_ref} onChange={update("student_ref")} />
              </div>
            )}
            {role === "institution" && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                Your institution's wallet must be authorized on the smart contract before it can issue on-chain. The
                contract owner calls <span className="mono">authorizeInstitution()</span> for it.
              </p>
            )}
            {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            <button type="submit" className="btn-primary w-full !py-3" disabled={busy}>
              {busy ? <Spinner /> : <UserPlus className="h-4 w-4" />} Create account
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-emerald-600 hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
