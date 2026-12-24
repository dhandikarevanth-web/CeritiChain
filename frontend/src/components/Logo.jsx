import { ShieldCheck } from "lucide-react";

export default function Logo({ dark = false, compact = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-navy-900 shadow-soft">
        <ShieldCheck className="h-5 w-5 text-emerald-400" strokeWidth={2.4} />
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
      </span>
      {!compact && (
        <span className={`font-display text-lg font-extrabold tracking-tight ${dark ? "text-white" : "text-navy-900"}`}>
          Certi<span className="text-emerald-500">Chain</span>
        </span>
      )}
    </span>
  );
}
