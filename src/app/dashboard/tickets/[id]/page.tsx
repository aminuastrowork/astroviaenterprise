import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, History } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { StaffTicketControls } from "@/components/StaffTicketControls";
import { TicketOverviewCard } from "@/components/TicketOverviewCard";
import { TicketPaymentsPanel } from "@/components/TicketPaymentsPanel";
import { TicketThreadAndAttachments } from "@/components/TicketThreadAndAttachments";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/payments";
import { isStaffRole } from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";

export const dynamic = "force-dynamic";

export default async function StaffTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isStaffRole(user.role)) redirect("/portal");

  const { id } = await params;
  const [ticket, staffList] = await Promise.all([
    prisma.ticket.findUnique({
      where: { id },
      include: {
        platform: true,
        customer: { select: { id: true, name: true, email: true } },
        assignedAgent: { select: { id: true, name: true, email: true } },
        comments: {
          include: { author: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
        attachments: {
          include: { uploadedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
        auditLogs: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: "desc" },
        },
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, role: { in: ["AGENT", "ADMIN"] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!ticket) notFound();

  const serializedComments = ticket.comments.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
  }));
  const serializedAttachments = ticket.attachments.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }));
  const serializedPayments = ticket.payments.map((p) => ({
    ...p,
    amountFormatted: formatMoney(p.amountMinor, p.currency),
    paidAt: p.paidAt ? p.paidAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link
          href="/dashboard"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Case Queue
        </Link>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <TicketOverviewCard ticket={ticket} isOverdue={isTicketOverdue(ticket)} />

            <Suspense fallback={null}>
              <TicketPaymentsPanel
                ticketId={ticket.id}
                isStaff={true}
                initialPayments={serializedPayments}
              />
            </Suspense>

            <TicketThreadAndAttachments
              ticketId={ticket.id}
              isStaff={true}
              initialComments={serializedComments}
              initialAttachments={serializedAttachments}
            />
          </div>

          <div className="space-y-6">
            <StaffTicketControls
              ticketId={ticket.id}
              initialStatus={ticket.status}
              initialPriority={ticket.priority}
              initialAgentId={ticket.assignedAgentId}
              initialExternalCaseRef={ticket.externalCaseRef}
              staffList={staffList}
            />

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                  Audit Trail
                </h2>
              </div>

              <ul className="mt-4 space-y-3 text-xs">
                {ticket.auditLogs.map((log) => (
                  <li key={log.id} className="border-l-2 border-slate-200 pl-3">
                    <div className="font-semibold text-slate-800">{log.action}</div>
                    <div className="text-slate-600">
                      By {log.actor.name}
                      {log.previousValue || log.newValue
                        ? ` · ${log.previousValue ?? "—"} → ${log.newValue ?? "—"}`
                        : ""}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
