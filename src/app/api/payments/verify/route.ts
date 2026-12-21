import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  isPaystackConfigured,
  markPaymentAsPaid,
  verifyPaystackTransaction,
} from "@/lib/payments";
import { canAccessTicket, requireApiAuth } from "@/lib/rbac";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const reference = url.searchParams.get("reference")?.trim();
  if (!reference) {
    return NextResponse.json({ error: "Payment reference is required" }, { status: 400 });
  }

  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: {
      ticket: { select: { customerId: true } },
    },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, payment.ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (payment.status === "PAID") {
    return NextResponse.json({ payment });
  }
  if (!isPaystackConfigured()) {
    return NextResponse.json(
      { error: "Paystack is not configured on this server" },
      { status: 503 }
    );
  }

  try {
    const verification = await verifyPaystackTransaction(reference);
    if (
      verification.paid &&
      verification.amountMinor === payment.amountMinor &&
      verification.currency.toUpperCase() === payment.currency.toUpperCase()
    ) {
      const updated = await markPaymentAsPaid({
        reference,
        providerRef: verification.providerRef,
        actorId: auth.user.id,
      });
      return NextResponse.json({ payment: updated, verified: true });
    }

    return NextResponse.json({
      payment,
      verified: false,
      gatewayStatus: verification.status,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
