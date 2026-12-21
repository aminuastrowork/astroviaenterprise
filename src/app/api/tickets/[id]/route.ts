import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  canAccessTicket,
  canViewComment,
  isStaffRole,
  requireApiAuth,
  requireApiStaff,
} from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";
import { updateTicketRecord } from "@/lib/tickets";
import { updateTicketSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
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
        include: { uploadedBy: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      auditLogs: {
        include: { actor: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const staff = isStaffRole(auth.user.role);

  return NextResponse.json({
    ticket: {
      ...ticket,
      isOverdue: isTicketOverdue(ticket),
      comments: ticket.comments.filter((c) => canViewComment(auth.user, c)),
      auditLogs: staff
        ? ticket.auditLogs
        : ticket.auditLogs.filter((l) => l.action !== "ASSIGNED"),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const staffCheck = await requireApiStaff();
  if (staffCheck.error) return staffCheck.error;

  const { id } = await context.params;
  try {
    const body = await request.json().catch(() => null);
    const parsed = updateTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ticket update" },
        { status: 400 }
      );
    }

    const updated = await updateTicketRecord({
      ticketId: id,
      actorId: staffCheck.user.id,
      status: parsed.data.status,
      priority: parsed.data.priority,
      assignedAgentId: parsed.data.assignedAgentId,
      externalCaseRef: parsed.data.externalCaseRef,
    });

    if (!updated) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update ticket";
    const status = message.includes("Assigned user") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
