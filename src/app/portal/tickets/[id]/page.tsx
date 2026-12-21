import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { TicketOverviewCard } from "@/components/TicketOverviewCard";
import { TicketPaymentsPanel } from "@/components/TicketPaymentsPanel";
import { TicketThreadAndAttachments } from "@/components/TicketThreadAndAttachments";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/payments";
import { canAccessTicket, canViewComment, isStaffRole } from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";

export const dynamic = "force-dynamic";

export default async function CustomerTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (isStaffRole(user.role)) {
    redirect(`/dashboard/tickets/${id}`);
  }

  const ticket = await prisma.ticket.findUnique({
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
      payments: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!ticket) notFound();
  if (!canAccessTicket(user, ticket)) {
    redirect("/portal");
  }

  const visibleComments = ticket.comments
    .filter((c) => canViewComment(user, c))
    .map((c) => ({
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

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <Link
          href="/portal"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Tickets
        </Link>

        <TicketOverviewCard ticket={ticket} isOverdue={isTicketOverdue(ticket)} />

        <Suspense fallback={null}>
          <TicketPaymentsPanel
            ticketId={ticket.id}
            isStaff={false}
            initialPayments={serializedPayments}
          />
        </Suspense>

        <TicketThreadAndAttachments
          ticketId={ticket.id}
          isStaff={false}
          initialComments={visibleComments}
          initialAttachments={serializedAttachments}
        />
      </main>
    </div>
  );
}
