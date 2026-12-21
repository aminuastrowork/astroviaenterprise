import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isTicketOverdue } from "@/lib/sla";
import { trackTicketSchema } from "@/lib/validators";

/**
 * Public verified ticket status lookup.
 * Requires both exact ticketNumber and matching customer email, and returns
 * only non-sensitive tracking fields (never incident narrative or internal notes).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = trackTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid tracking lookup input" },
        { status: 400 }
      );
    }

    const ticket = await prisma.ticket.findFirst({
      where: {
        ticketNumber: parsed.data.ticketNumber,
        customer: { email: parsed.data.email },
      },
      select: {
        ticketNumber: true,
        issueType: true,
        priority: true,
        status: true,
        summary: true,
        externalCaseRef: true,
        slaDueAt: true,
        resolvedAt: true,
        createdAt: true,
        updatedAt: true,
        platform: { select: { name: true } },
        assignedAgent: { select: { name: true } },
      },
    });

    if (!ticket) {
      return NextResponse.json(
        { error: "No matching ticket found for that ticket number and email." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      tracking: {
        ticketNumber: ticket.ticketNumber,
        platformName: ticket.platform.name,
        issueType: ticket.issueType,
        priority: ticket.priority,
        status: ticket.status,
        summary: ticket.summary,
        externalCaseRef: ticket.externalCaseRef,
        assignedStatus: ticket.assignedAgent
          ? `Assigned (${ticket.assignedAgent.name})`
          : "Pending specialist assignment",
        isOverdue: isTicketOverdue(ticket),
        slaDueAt: ticket.slaDueAt.toISOString(),
        resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Ticket lookup failed" }, { status: 500 });
  }
}
