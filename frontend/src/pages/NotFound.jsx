import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import PublicHeader from "../components/PublicHeader.jsx";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-20">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-navy-900 text-emerald-400">
            <Compass className="h-7 w-7" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-navy-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-600">The page you were looking for does not exist or has moved.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Link to="/" className="btn-ghost">Back to home</Link>
            <Link to="/verify" className="btn-primary">Verify a certificate</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
