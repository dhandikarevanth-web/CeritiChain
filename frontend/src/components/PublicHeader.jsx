import { Link, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard } from "lucide-react";
import Logo from "./Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { ROLE_HOME } from "../utils/chainMeta.js";

const links = [
  { to: "/#features", label: "Features" },
  { to: "/#how-it-works", label: "How It Works" },
  { to: "/verify", label: "Verify" },
  { to: "/assistant", label: "CertiChain AI" },
];

export default function PublicHeader() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link to="/" aria-label="CertiChain home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {links.map((link) =>
            link.to.startsWith("/#") ? (
              <a key={link.to} href={link.to} className="nav-link">
                {link.label}
              </a>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav-link ${isActive ? "!text-emerald-600" : ""}`}
              >
                {link.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <button className="btn-dark !py-2 !px-3.5 text-sm" onClick={() => navigate(ROLE_HOME[user.role] || "/")}>
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </button>
          ) : (
            <>
              <Link to="/login" className="btn-ghost !py-2 !px-3.5 text-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary !py-2 !px-3.5 text-sm">
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
