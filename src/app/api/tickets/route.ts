import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isStaffRole, requireApiAuth } from "@/lib/rbac";
import { isTicketOverdue } from "@/lib/sla";
import { createTicketRecord } from "@/lib/tickets";
import { createTicketSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const platformId = url.searchParams.get("platformId");
  const priority = url.searchParams.get("priority");
  const search = url.searchParams.get("q")?.trim();
  const overdueOnly = url.searchParams.get("overdue") === "1";

  const where: Record<string, unknown> = {};
  if (!isStaffRole(auth.user.role)) {
    where.customerId = auth.user.id;
  }

  if (status && status !== "ALL") where.status = status;
  if (platformId && platformId !== "ALL") where.platformId = platformId;
  if (priority && priority !== "ALL") where.priority = priority;

  if (search) {
    where.OR = [
      { ticketNumber: { contains: search } },
      { affectedIdentifier: { contains: search } },
      { summary: { contains: search } },
      { externalCaseRef: { contains: search } },
    ];
  }

  const tickets = await prisma.ticket.findMany({
    where,
    include: {
      platform: { select: { id: true, name: true, slug: true, category: true } },
      customer: { select: { id: true, name: true, email: true } },
      assignedAgent: { select: { id: true, name: true, email: true } },
      _count: { select: { comments: true, attachments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  const enriched = tickets
    .map((t) => ({
      ...t,
      isOverdue: isTicketOverdue(t, now),
    }))
    .filter((t) => (overdueOnly ? t.isOverdue : true));

  return NextResponse.json({ tickets: enriched });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ticket input" },
        { status: 400 }
      );
    }

    const ticket = await createTicketRecord({
      customerId: auth.user.id,
      platformId: parsed.data.platformId,
      issueType: parsed.data.issueType,
      affectedIdentifier: parsed.data.affectedIdentifier,
      contactPhone: parsed.data.contactPhone,
      externalCaseRef: parsed.data.externalCaseRef,
      priority: parsed.data.priority,
      summary: parsed.data.summary,
      description: parsed.data.description,
      platformData: parsed.data.platformData,
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create ticket";
    const status = message.includes("unavailable") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
