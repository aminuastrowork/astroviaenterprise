"use client";

import { Download, Printer } from "lucide-react";

export function ReportsToolbar({ exportUrl }: { exportUrl: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <a
        href={exportUrl}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
      >
        <Download className="h-4 w-4" />
        Export CSV
      </a>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <Printer className="h-4 w-4" />
        Print / Save PDF
      </button>
    </div>
  );
}
