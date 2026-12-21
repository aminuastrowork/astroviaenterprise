import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { FinanceActions } from "@/components/FinanceActions";
import { ReportsToolbar } from "@/components/ReportsToolbar";
import { getSessionUser } from "@/lib/auth";
import {
  PAYMENT_CURRENCIES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "@/lib/constants";
import {
  generateFinanceReport,
  isPaystackConfigured,
  parseFinanceFilters,
} from "@/lib/payments";
import { isAdminRole, isStaffRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  REFUNDED: "bg-slate-100 text-slate-700 border-slate-200",
};

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!isStaffRole(user.role)) redirect("/portal");
  if (!isAdminRole(user.role)) redirect("/dashboard");

  const resolvedParams = await searchParams;
  const filters = parseFinanceFilters(resolvedParams);
  const report = await generateFinanceReport(filters);
  const paystackReady = isPaystackConfigured();

  const exportQuery = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v) exportQuery.set(k, v);
  }
  const exportUrl = `/api/finance/export${exportQuery.toString() ? `?${exportQuery.toString()}` : ""}`;

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Astrovia Finance &amp; Payment Ledger
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Paystack gateway status:{" "}
              <span
                className={`font-semibold ${
                  paystackReady ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {paystackReady
                  ? "Connected (Live/Test Key Configured)"
                  : "Awaiting PAYSTACK_SECRET_KEY in .env"}
              </span>
            </p>
          </div>
          <ReportsToolbar exportUrl={exportUrl} />
        </div>

        {/* Filters */}
        <form
          method="GET"
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6 print:hidden"
        >
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Search</label>
            <input
              type="text"
              name="q"
              defaultValue={filters.q ?? ""}
              placeholder="Ref, ticket #, email..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">From Date</label>
            <input
              type="date"
              name="from"
              defaultValue={filters.from ?? ""}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">To Date</label>
            <input
              type="date"
              name="to"
              defaultValue={filters.to ?? ""}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Status</label>
            <select
              name="status"
              defaultValue={filters.status ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Statuses</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PAYMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Currency</label>
            <select
              name="currency"
              defaultValue={filters.currency ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Currencies</option>
              {PAYMENT_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Apply
            </button>
          </div>
        </form>

        {/* Finance KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Revenue Collected
            </div>
            <div className="mt-2 space-y-1">
              {report.summary.paidTotals.length === 0 ? (
                <div className="text-xl font-bold text-slate-900">0.00</div>
              ) : (
                report.summary.paidTotals.map((t) => (
                  <div key={t.currency} className="text-xl font-bold text-emerald-700">
                    {t.formatted}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Pending Receivables
            </div>
            <div className="mt-2 space-y-1">
              {report.summary.pendingTotals.length === 0 ? (
                <div className="text-xl font-bold text-slate-900">0.00</div>
              ) : (
                report.summary.pendingTotals.map((t) => (
                  <div key={t.currency} className="text-xl font-bold text-amber-700">
                    {t.formatted}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Paid Invoices
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {report.summary.paidCount}{" "}
              <span className="text-sm font-normal text-slate-500">
                / {report.summary.totalCount}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Failed / Refunded
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-600">
              {report.summary.failedOrRefundedCount}
            </div>
          </div>
        </div>

        {/* Ledger Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Transaction Ledger ({report.rows.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Ticket / Platform</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                      No payment records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row) => {
                    const tone =
                      STATUS_TONE[row.status as PaymentStatus] ??
                      "bg-slate-100 text-slate-700 border-slate-200";
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                          {row.reference}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/dashboard/tickets/${row.ticketId}`}
                            className="font-mono font-semibold text-indigo-600 hover:underline"
                          >
                            {row.ticketNumber}
                          </Link>
                          <div className="text-[11px] text-slate-500">{row.platformName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{row.customerName}</div>
                          <div className="text-[11px] text-slate-500">{row.customerEmail}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{row.description}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {row.amountFormatted}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}
                          >
                            {PAYMENT_STATUS_LABELS[row.status as PaymentStatus] ?? row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {new Date(row.paidAt ?? row.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right print:hidden">
                          <FinanceActions paymentId={row.id} status={row.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
