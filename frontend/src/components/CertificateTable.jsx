import { motion } from "framer-motion";
import { Eye, FileText } from "lucide-react";
import StatusBadge, { ChainModeBadge } from "./StatusBadge.jsx";
import { formatDate } from "../utils/chainMeta.js";
import { shortenHash } from "../services/hash.js";

export default function CertificateTable({ certificates, onView, actions, loading = false }) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Certificate</th>
              <th className="px-5 py-3 font-semibold">Holder</th>
              <th className="px-5 py-3 font-semibold">Institution</th>
              <th className="px-5 py-3 font-semibold">Issued</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {certificates.map((cert, index) => (
              <motion.tr
                key={cert.cert_id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(index * 0.03, 0.3) }}
                className="transition hover:bg-slate-50/80"
              >
                <td className="px-5 py-3.5">
                  <button onClick={() => onView?.(cert)} className="group text-left">
                    <span className="mono block font-semibold text-navy-900 group-hover:text-emerald-600">{cert.cert_id}</span>
                    <span className="mt-0.5 block max-w-[220px] truncate text-xs text-slate-500">{cert.course}</span>
                  </button>
                </td>
                <td className="px-5 py-3.5">
                  <p className="font-medium text-navy-900">{cert.student_name}</p>
                  <p className="text-xs text-slate-500">{cert.student_ref || "—"}</p>
                </td>
                <td className="px-5 py-3.5 text-slate-700">{cert.institution_name}</td>
                <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">{formatDate(cert.issue_date)}</td>
                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge cert={cert} />
                    <ChainModeBadge cert={cert} />
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => onView?.(cert)} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-navy-900" title="View details">
                      <Eye className="h-4 w-4" />
                    </button>
                    {actions?.(cert)}
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 lg:hidden">
        {certificates.map((cert) => (
          <button
            key={cert.cert_id}
            onClick={() => onView?.(cert)}
            className="block w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-soft transition active:scale-[0.99]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mono font-semibold text-navy-900">{cert.cert_id}</p>
                <p className="mt-0.5 truncate text-sm font-medium text-navy-800">{cert.course}</p>
              </div>
              <FileText className="h-4 w-4 shrink-0 text-slate-300" />
            </div>
            <p className="mt-2 text-sm text-slate-600">{cert.student_name} · {cert.institution_name}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <StatusBadge cert={cert} />
              <ChainModeBadge cert={cert} />
              <span className="ml-auto text-xs text-slate-400">{formatDate(cert.issue_date)}</span>
            </div>
            <p className="mono mt-2 text-[11px] text-slate-400">{shortenHash(cert.file_sha256, 14, 8)}</p>
          </button>
        ))}
      </div>
    </>
  );
}
