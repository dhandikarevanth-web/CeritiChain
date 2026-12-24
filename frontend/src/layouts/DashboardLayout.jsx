import { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  FlaskConical,
  Files,
  FilePlus2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Logo from "../components/Logo.jsx";
import WalletButton from "../components/WalletButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import useHealth from "../hooks/useHealth.js";

const NAV = {
  institution: [
    { to: "/institution", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/institution/issue", label: "Issue Certificate", icon: FilePlus2 },
    { to: "/institution/certificates", label: "Certificates", icon: Files },
    { to: "/verify", label: "Verify", icon: ShieldCheck },
    { to: "/assistant", label: "CertiChain AI", icon: Sparkles },
  ],
  student: [
    { to: "/student", label: "My Certificates", icon: GraduationCap, end: true },
    { to: "/verify", label: "Verify Certificate", icon: ShieldCheck },
    { to: "/assistant", label: "CertiChain AI", icon: Sparkles },
  ],
  employer: [
    { to: "/employer", label: "Verification Workspace", icon: SearchCheck, end: true },
    { to: "/verify", label: "Public Verify", icon: ShieldCheck },
    { to: "/assistant", label: "CertiChain AI", icon: Sparkles },
  ],
};

const ROLE_LABEL = {
  institution: "Institution / Administrator",
  student: "Student / Certificate Holder",
  employer: "Employer / Verifier",
};

function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV[user.role] || NAV.employer;

  return (
    <div className="flex h-full flex-col bg-navy-950 text-slate-300">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo dark />
        <button className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 lg:hidden" onClick={onNavigate} aria-label="Close navigation">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pb-2 pt-3">
        <p className="px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Workspace</p>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                  : "text-slate-300 hover:bg-navy-900 hover:text-white"
              }`
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="m-3 rounded-2xl border border-navy-800 bg-navy-900/70 p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-slate-400">{ROLE_LABEL[user.role]}</p>
          </div>
        </div>
        <button
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-navy-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { health } = useHealth();
  const { user } = useAuth();
  const demoBanner = useMemo(() => health && !health.chain?.configured, [health]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="absolute inset-y-0 left-0 w-72 shadow-2xl"
            >
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-sm text-slate-500 sm:inline">
              {ROLE_LABEL[user.role]}
              {user.organization ? <span className="text-slate-400"> · {user.organization}</span> : null}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <WalletButton compact />
          </div>
        </header>

        {demoBanner && (
          <div className="border-b border-violet-200 bg-violet-50 px-4 py-2.5 text-xs text-violet-900 sm:px-6">
            <span className="inline-flex items-center gap-1.5">
              <FlaskConical className="h-3.5 w-3.5" />
              <strong>Demo mode:</strong> no blockchain RPC is configured on the server, so new certificates are saved as
              clearly-labelled demo records. Configure RPC_URL and CONTRACT_ADDRESS to register on-chain.
            </span>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
