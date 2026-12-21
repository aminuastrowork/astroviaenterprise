import Link from "next/link";
import { redirect } from "next/navigation";
import { PlusCircle, Ticket } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { IssueBadge, PriorityBadge, SlaBadge, StatusBadge } from "@/components/Badges";
import { getSessionUser } from "@/lib/auth";
import { isTerminalStatus } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";

export const dynamic = "force-dynamic";

export default async function CustomerPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (isStaffRole(user.role)) redirect("/dashboard");

  const tickets = await prisma.ticket.findMany({
    where: { customerId: user.id },
    include: {
      platform: { select: { name: true } },
      assignedAgent: { select: { name: true } },
      _count: { select: { comments: true, attachments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  const activeCount = tickets.filter((t) => !isTerminalStatus(t.status)).length;
  const resolvedCount = tickets.length - activeCount;

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Recovery Tickets</h1>
            <p className="mt-1 text-sm text-slate-600">
              Track progress, upload supporting evidence, and reply to Astrovia specialists.
            </p>
          </div>
          <Link
            href="/portal/tickets/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            New Support Ticket
          </Link>
        </div>

        {/* Summary KPIs */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Tickets
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{tickets.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Active Cases
            </div>
            <div className="mt-2 text-2xl font-bold text-indigo-600">{activeCount}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Resolved / Closed
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-600">{resolvedCount}</div>
          </div>
        </div>

        {/* Ticket List */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {tickets.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Ticket className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">No tickets submitted yet</h2>
              <p className="mt-1 text-sm text-slate-500">
                Create your first account recovery ticket to begin tracking with Astrovia Enterprise.
              </p>
              <Link
                href="/portal/tickets/new"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Submit a Ticket
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Case</th>
                    <th className="px-4 py-3">Platform &amp; Identifier</th>
                    <th className="px-4 py-3">Issue</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority / SLA</th>
                    <th className="px-4 py-3">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((t) => {
                    const overdue = isTicketOverdue(t, now);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/portal/tickets/${t.id}`}
                            className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            {t.ticketNumber}
                          </Link>
                          <div className="mt-0.5 max-w-xs truncate font-medium text-slate-900">
                            <Link href={`/portal/tickets/${t.id}`} className="hover:underline">
                              {t.summary}
                            </Link>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{t.platform.name}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {t.affectedIdentifier}
                          </div>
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
                            <SlaBadge overdue={overdue} />
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {new Date(t.updatedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
