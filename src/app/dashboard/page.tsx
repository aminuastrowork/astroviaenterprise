import Link from "next/link";
import { redirect } from "next/navigation";
import { FileBarChart2, PlusCircle, Search } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { IssueBadge, PriorityBadge, SlaBadge, StatusBadge } from "@/components/Badges";
import { getSessionUser } from "@/lib/auth";
import {
  isTerminalStatus,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isStaffRole(user.role)) redirect("/portal");

  const resolved = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = first(resolved.q).trim();
  const status = first(resolved.status) || "ALL";
  const platformId = first(resolved.platformId) || "ALL";
  const priority = first(resolved.priority) || "ALL";
  const overdueOnly = first(resolved.overdue) === "1";

  const where: Record<string, unknown> = {};
  if (status !== "ALL") where.status = status;
  if (platformId !== "ALL") where.platformId = platformId;
  if (priority !== "ALL") where.priority = priority;
  if (q) {
    where.OR = [
      { ticketNumber: { contains: q } },
      { affectedIdentifier: { contains: q } },
      { summary: { contains: q } },
      { externalCaseRef: { contains: q } },
    ];
  }

  const [platforms, allTickets, filteredTickets] = await Promise.all([
    prisma.platform.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.ticket.findMany({
      select: { status: true, slaDueAt: true, resolvedAt: true },
    }),
    prisma.ticket.findMany({
      where,
      include: {
        platform: { select: { name: true } },
        customer: { select: { name: true, email: true } },
        assignedAgent: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const now = new Date();
  const totalCases = allTickets.length;
  const openCases = allTickets.filter((t) => !isTerminalStatus(t.status)).length;
  const overdueOpen = allTickets.filter(
    (t) => !isTerminalStatus(t.status) && isTicketOverdue(t, now)
  ).length;
  const resolvedCases = totalCases - openCases;

  const displayed = filteredTickets
    .map((t) => ({ ...t, isOverdue: isTicketOverdue(t, now) }))
    .filter((t) => (overdueOnly ? t.isOverdue : true));

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Operations Case Queue</h1>
            <p className="mt-1 text-sm text-slate-600">
              Triage incoming recovery tickets, manage escalations, and monitor SLA compliance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/reports"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileBarChart2 className="h-4 w-4" />
              View Reports
            </Link>
            <Link
              href="/portal/tickets/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Log Ticket
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Cases
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{totalCases}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Active Queue
            </div>
            <div className="mt-2 text-2xl font-bold text-indigo-600">{openCases}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              SLA Overdue (Open)
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-600">{overdueOpen}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Resolved / Closed
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-600">{resolvedCases}</div>
          </div>
        </div>

        {/* Filters */}
        <form
          method="GET"
          className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
        >
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search ticket #, handle, email, case ref..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            name="platformId"
            defaultValue={platformId}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Platforms</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            name="status"
            defaultValue={status}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Statuses</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <select
            name="priority"
            defaultValue={priority}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <input type="checkbox" name="overdue" value="1" defaultChecked={overdueOnly} />
              Overdue
            </label>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Filter
            </button>
          </div>
        </form>

        {/* Table */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Case &amp; Client</th>
                  <th className="px-4 py-3">Platform / Account</th>
                  <th className="px-4 py-3">Issue</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority &amp; SLA</th>
                  <th className="px-4 py-3">Assignee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayed.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      No tickets match the selected filters.
                    </td>
                  </tr>
                ) : (
                  displayed.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/dashboard/tickets/${t.id}`}
                          className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          {t.ticketNumber}
                        </Link>
                        <div className="mt-0.5 max-w-xs truncate font-medium text-slate-900">
                          <Link href={`/dashboard/tickets/${t.id}`} className="hover:underline">
                            {t.summary}
                          </Link>
                        </div>
                        <div className="text-xs text-slate-500">{t.customer.name}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{t.platform.name}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {t.affectedIdentifier}
                        </div>
                        {t.externalCaseRef && (
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            Ref: {t.externalCaseRef}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <IssueBadge issueType={t.issueType} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityBadge priority={t.priority} />
                          <SlaBadge overdue={t.isOverdue} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {t.assignedAgent?.name ?? (
                          <span className="text-amber-700 font-medium">Unassigned</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
