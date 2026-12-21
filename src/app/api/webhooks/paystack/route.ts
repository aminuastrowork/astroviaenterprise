import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  markPaymentAsPaid,
  verifyPaystackWebhookSignature,
} from "@/lib/payments";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: {
      id?: string | number;
      reference?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  if (event.event === "charge.success" && event.data?.reference) {
    const reference = event.data.reference;
    const payment = await prisma.payment.findUnique({
      where: { reference },
      select: { amountMinor: true, currency: true },
    });

    if (
      payment &&
      Number(event.data.amount) === payment.amountMinor &&
      String(event.data.currency ?? "").toUpperCase() === payment.currency.toUpperCase()
    ) {
      await markPaymentAsPaid({
        reference,
        providerRef: event.data.id ? String(event.data.id) : reference,
      });
    }
  }

  return NextResponse.json({ received: true });
}
