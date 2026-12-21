import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/Badges";
import { ReportsToolbar } from "@/components/ReportsToolbar";
import { getSessionUser } from "@/lib/auth";
import {
  ISSUE_TYPE_LABELS,
  ISSUE_TYPES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type IssueType,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/rbac";
import { generateTicketReport, parseReportFilters } from "@/lib/reports";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isStaffRole(user.role)) redirect("/portal");

  const resolvedParams = await searchParams;
  const filters = parseReportFilters(resolvedParams);

  const [report, platforms, staff] = await Promise.all([
    generateTicketReport(filters),
    prisma.platform.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      where: { isActive: true, role: { in: ["AGENT", "ADMIN"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const exportQuery = new URLSearchParams();
  for (const [key, val] of Object.entries(filters)) {
    if (val) exportQuery.set(key, val);
  }
  const exportUrl = `/api/reports/export${exportQuery.toString() ? `?${exportQuery.toString()}` : ""}`;

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Astrovia Recovery &amp; SLA Management Report
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Generated {new Date(report.generatedAt).toLocaleString()} · Platform performance,
              resolution rates, and SLA tracking
            </p>
          </div>
          <ReportsToolbar exportUrl={exportUrl} />
        </div>

        {/* Report Filters */}
        <form
          method="GET"
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-8 print:hidden"
        >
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
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Platform</label>
            <select
              name="platformId"
              defaultValue={filters.platformId ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Platforms</option>
              {platforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Status</label>
            <select
              name="status"
              defaultValue={filters.status ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Statuses</option>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Issue Type</label>
            <select
              name="issueType"
              defaultValue={filters.issueType ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Issues</option>
              {ISSUE_TYPES.map((i) => (
                <option key={i} value={i}>
                  {ISSUE_TYPE_LABELS[i]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Specialist
            </label>
            <select
              name="assignedAgentId"
              defaultValue={filters.assignedAgentId ?? "ALL"}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Staff</option>
              <option value="UNASSIGNED">Unassigned</option>
              {staff.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Priority</label>
            <select
              name="priority"
              defaultValue={filters.priority ?? "ALL"}
              aria-label="Priority"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="ALL">All Priorities</option>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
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

        {/* Executive KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Cases in Scope
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {report.summary.totalCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Open Cases
            </div>
            <div className="mt-2 text-2xl font-bold text-indigo-600">
              {report.summary.openCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Resolution Rate
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-600">
              {report.summary.resolutionRatePct}%
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Avg Resolution Time
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {report.summary.avgResolutionHours !== null
                ? `${report.summary.avgResolutionHours}h`
                : "—"}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Overdue SLA (Open)
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-600">
              {report.summary.overdueOpenCount}
            </div>
          </div>
        </div>

        {/* Breakdown Panels */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Volume by Platform</h2>
            <div className="mt-4 space-y-3">
              {report.byPlatform.length === 0 ? (
                <p className="text-sm text-slate-500">No data for current filters.</p>
              ) : (
                report.byPlatform.map((item) => {
                  const pct =
                    report.summary.totalCount > 0
                      ? Math.round((item.total / report.summary.totalCount) * 100)
                      : 0;
                  return (
                    <div key={item.platformId}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">{item.platformName}</span>
                        <span className="text-xs text-slate-600">
                          {item.total} cases ({item.resolved} resolved · {item.overdue} overdue)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Volume by Issue Category</h2>
            <div className="mt-4 space-y-3">
              {report.byIssueType.length === 0 ? (
                <p className="text-sm text-slate-500">No data for current filters.</p>
              ) : (
                report.byIssueType.map((item) => {
                  const pct =
                    report.summary.totalCount > 0
                      ? Math.round((item.total / report.summary.totalCount) * 100)
                      : 0;
                  return (
                    <div key={item.issueType}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">
                          {ISSUE_TYPE_LABELS[item.issueType as IssueType] ?? item.issueType}
                        </span>
                        <span className="text-xs text-slate-600">
                          {item.total} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Detailed Report Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Detailed Case Ledger ({report.rows.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ticket #</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">Affected Account</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority / SLA</th>
                  <th className="px-4 py-3">Specialist</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-600">
                      <Link href={`/dashboard/tickets/${row.id}`} className="hover:underline">
                        {row.ticketNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.platformName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {row.affectedIdentifier}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.customerName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <PriorityBadge priority={row.priority} />
                        <SlaBadge overdue={row.isOverdue} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.agentName ?? "Unassigned"}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
