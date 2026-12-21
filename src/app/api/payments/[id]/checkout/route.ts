import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  initializePaystackCheckout,
  isPaystackConfigured,
} from "@/lib/payments";
import { canAccessTicket, requireApiAuth } from "@/lib/rbac";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      {
        error:
          "Paystack is not configured yet. Add PAYSTACK_SECRET_KEY in .env to enable checkout.",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      ticket: { select: { id: true, ticketNumber: true, customerId: true } },
      customer: { select: { email: true, name: true } },
    },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment invoice not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, payment.ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (payment.status === "PAID") {
    return NextResponse.json(
      { error: "This invoice has already been paid" },
      { status: 400 }
    );
  }

  try {
    const baseUrl = (
      process.env.APP_BASE_URL?.trim() || "http://localhost:3000"
    ).replace(/\/+$/, "");
    const callbackUrl = `${baseUrl}/portal/tickets/${payment.ticket.id}?paymentRef=${encodeURIComponent(payment.reference)}`;

    const session = await initializePaystackCheckout({
      email: payment.customer.email,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      reference: payment.reference,
      callbackUrl,
      metadata: {
        paymentId: payment.id,
        ticketId: payment.ticket.id,
        ticketNumber: payment.ticket.ticketNumber,
      },
    });

    await prisma.payment.update({
      where: { id: payment.id },
      data: { checkoutUrl: session.authorizationUrl },
    });

    return NextResponse.json({
      authorizationUrl: session.authorizationUrl,
      reference: session.reference,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not initialize Paystack checkout";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
