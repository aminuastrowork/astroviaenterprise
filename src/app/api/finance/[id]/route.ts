import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/rbac";
import { updatePaymentSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  const { id } = await context.params;
  try {
    const body = await request.json().catch(() => null);
    const parsed = updatePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment update" },
        { status: 400 }
      );
    }

    const existing = await prisma.payment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id },
        data: {
          status: parsed.data.status,
          paidAt:
            parsed.data.status === "PAID" && !existing.paidAt
              ? new Date()
              : existing.paidAt,
        },
      });

      await tx.ticketAuditLog.create({
        data: {
          ticketId: existing.ticketId,
          actorId: adminCheck.user.id,
          action: "PAYMENT_STATUS_UPDATED",
          previousValue: existing.status,
          newValue: parsed.data.status,
          metadataJson: JSON.stringify({ reference: existing.reference }),
        },
      });

      return payment;
    });

    return NextResponse.json({ payment: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update payment" }, { status: 500 });
  }
}
