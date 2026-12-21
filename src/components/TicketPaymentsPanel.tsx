"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, PlusCircle } from "lucide-react";
import {
  PAYMENT_CURRENCIES,
  PAYMENT_STATUS_LABELS,
  type PaymentCurrency,
  type PaymentStatus,
} from "@/lib/constants";

export interface TicketPaymentItem {
  id: string;
  reference: string;
  provider: string;
  description: string;
  amountMinor: number;
  currency: string;
  amountFormatted: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  REFUNDED: "bg-slate-100 text-slate-700 border-slate-200",
};

export function TicketPaymentsPanel({
  ticketId,
  isStaff,
  initialPayments,
}: {
  ticketId: string;
  isStaff: boolean;
  initialPayments: TicketPaymentItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [amountMajor, setAmountMajor] = useState("");
  const [currency, setCurrency] = useState<PaymentCurrency>("NGN");
  const [description, setDescription] = useState("Account Recovery Service Fee");
  const [creating, setCreating] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const callbackRef = searchParams.get("paymentRef");

  useEffect(() => {
    if (!callbackRef) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/payments/verify?reference=${encodeURIComponent(callbackRef)}`
        );
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.verified) {
          setNotice(`Payment ${callbackRef} verified and confirmed.`);
          router.refresh();
        } else if (!res.ok) {
          setError(data.error ?? "Could not verify payment callback");
        }
      } catch {
        if (active) setError("Network error verifying payment callback");
      }
    })();
    return () => {
      active = false;
    };
  }, [callbackRef, router]);

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setCreating(true);

    try {
      const res = await fetch(`/api/tickets/${ticketId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMajor: Number(amountMajor),
          currency,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create invoice");
      } else {
        setAmountMajor("");
        setNotice(`Invoice ${data.payment.reference} created.`);
        router.refresh();
      }
    } catch {
      setError("Network error creating invoice");
    } finally {
      setCreating(false);
    }
  }

  async function handlePayNow(paymentId: string) {
    setError(null);
    setNotice(null);
    setPayingId(paymentId);

    try {
      const res = await fetch(`/api/payments/${paymentId}/checkout`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to start Paystack checkout");
        setPayingId(null);
        return;
      }
      window.location.href = data.authorizationUrl;
    } catch {
      setError("Network error starting Paystack checkout");
      setPayingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Billing &amp; Paystack Invoices ({initialPayments.length})
          </h2>
        </div>
        <span className="text-xs text-slate-500">Secured by Paystack Hosted Checkout</span>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {initialPayments.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          No payment invoices have been issued for this case yet.
        </p>
      ) : (
        <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
          {initialPayments.map((p) => {
            const tone =
              PAYMENT_TONE[p.status as PaymentStatus] ??
              "bg-slate-100 text-slate-700 border-slate-200";
            const label =
              PAYMENT_STATUS_LABELS[p.status as PaymentStatus] ?? p.status;

            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      {p.reference}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}
                    >
                      {label}
                    </span>
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-slate-900">
                    {p.description}
                  </div>
                  <div className="text-xs text-slate-500">
                    {p.paidAt
                      ? `Paid ${new Date(p.paidAt).toLocaleString()}`
                      : `Issued ${new Date(p.createdAt).toLocaleDateString()}`}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-base font-bold text-slate-900">
                    {p.amountFormatted}
                  </span>
                  {!isStaff && p.status === "PENDING" && (
                    <button
                      type="button"
                      disabled={payingId === p.id}
                      onClick={() => handlePayNow(p.id)}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {payingId === p.id ? "Redirecting..." : "Pay Now"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isStaff && (
        <form
          onSubmit={handleCreateInvoice}
          className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Invoice Description
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Amount &amp; Currency
            </label>
            <div className="flex gap-1.5">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as PaymentCurrency)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
              >
                {PAYMENT_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
                placeholder="25000"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              {creating ? "Issuing..." : "Request Payment"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
