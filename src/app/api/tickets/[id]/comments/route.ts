import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendTicketReplyEmail } from "@/lib/email";
import { canAccessTicket, isStaffRole, requireApiAuth } from "@/lib/rbac";
import { createCommentSchema } from "@/lib/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: {
      id: true,
      ticketNumber: true,
      customerId: true,
      platform: { select: { name: true } },
      customer: { select: { name: true, email: true } },
      assignedAgent: { select: { name: true, email: true } },
    },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid comment" },
        { status: 400 }
      );
    }

    // Customers may only create PUBLIC comments
    const visibility = isStaffRole(auth.user.role)
      ? parsed.data.visibility
      : "PUBLIC";

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.ticketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: auth.user.id,
          visibility,
          body: parsed.data.body,
        },
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
      });

      await tx.ticketAuditLog.create({
        data: {
          ticketId: ticket.id,
          actorId: auth.user.id,
          action: "COMMENT_ADDED",
          newValue: visibility,
        },
      });

      return created;
    });

    if (visibility === "PUBLIC") {
      if (isStaffRole(auth.user.role)) {
        await sendTicketReplyEmail({
          to: ticket.customer.email,
          recipientName: ticket.customer.name,
          authorName: auth.user.name,
          ticketId: ticket.id,
          ticketNumber: ticket.ticketNumber,
          platformName: ticket.platform.name,
          visibility,
          replyExcerpt: parsed.data.body,
          recipientIsStaff: false,
        });
      } else if (ticket.assignedAgent) {
        await sendTicketReplyEmail({
          to: ticket.assignedAgent.email,
          recipientName: ticket.assignedAgent.name,
          authorName: auth.user.name,
          ticketId: ticket.id,
          ticketNumber: ticket.ticketNumber,
          platformName: ticket.platform.name,
          visibility,
          replyExcerpt: parsed.data.body,
          recipientIsStaff: true,
        });
      }
    }

    return NextResponse.json({ comment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to post comment" }, { status: 500 });
  }
}
