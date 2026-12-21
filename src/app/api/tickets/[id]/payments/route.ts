import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  generateNextPaymentReference,
  toMinorUnits,
} from "@/lib/payments";
import { requireApiStaff } from "@/lib/rbac";
import { createPaymentSchema } from "@/lib/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const staffCheck = await requireApiStaff();
  if (staffCheck.error) return staffCheck.error;

  const { id } = await context.params;
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { id: true, customerId: true },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = createPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment request" },
        { status: 400 }
      );
    }

    const reference = await generateNextPaymentReference();
    const amountMinor = toMinorUnits(parsed.data.amountMajor);

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          reference,
          ticketId: ticket.id,
          customerId: ticket.customerId,
          provider: "PAYSTACK",
          description: parsed.data.description,
          amountMinor,
          currency: parsed.data.currency,
          status: "PENDING",
        },
      });

      await tx.ticketAuditLog.create({
        data: {
          ticketId: ticket.id,
          actorId: staffCheck.user.id,
          action: "PAYMENT_REQUESTED",
          newValue: `${parsed.data.currency} ${parsed.data.amountMajor.toFixed(2)}`,
          metadataJson: JSON.stringify({ reference }),
        },
      });

      return created;
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create payment invoice" },
      { status: 500 }
    );
  }
}
