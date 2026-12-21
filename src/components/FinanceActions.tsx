"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FinanceActions({
  paymentId,
  status,
}: {
  paymentId: string;
  status: string;
}) {
  const router = useRouter();
  const [updating, setUpdating] = useState(false);

  async function changeStatus(nextStatus: string) {
    setUpdating(true);
    try {
      await fetch(`/api/finance/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      router.refresh();
    } finally {
      setUpdating(false);
    }
  }

  if (status === "PENDING") {
    return (
      <button
        type="button"
        disabled={updating}
        onClick={() => changeStatus("PAID")}
        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
      >
        Mark Paid
      </button>
    );
  }

  if (status === "PAID") {
    return (
      <button
        type="button"
        disabled={updating}
        onClick={() => changeStatus("REFUNDED")}
        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
      >
        Mark Refunded
      </button>
    );
  }

  return <span className="text-[11px] text-slate-400">—</span>;
}
