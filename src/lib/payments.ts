import crypto from "crypto";
import { prisma } from "./db";
import { sendPaymentReceiptEmail } from "./email";

export function toMinorUnits(amountMajor: number): number {
  return Math.round(amountMajor * 100);
}

export function formatMoney(amountMinor: number, currency: string): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
}

function getPaystackSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("PAYSTACK_SECRET_KEY is not configured");
  }
  return key;
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secretOverride?: string
): boolean {
  const secret = secretOverride ?? process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function generateNextPaymentReference(): Promise<string> {
  const year = new Date().getUTCFullYear();
  const prefix = `AST-PAY-${year}-`;
  const latest = await prisma.payment.findFirst({
    where: { reference: { startsWith: prefix } },
    orderBy: { reference: "desc" },
    select: { reference: true },
  });

  let nextSeq = 1;
  if (latest) {
    const tail = latest.reference.slice(prefix.length);
    const parsed = Number.parseInt(tail, 10);
    if (!Number.isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function initializePaystackCheckout(input: {
  email: string;
  amountMinor: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<{ authorizationUrl: string; accessCode: string; reference: string }> {
  const secretKey = getPaystackSecretKey();

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountMinor,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata ?? {},
    }),
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.status || !payload?.data?.authorization_url) {
    throw new Error(
      payload?.message ?? "Failed to initialize Paystack checkout session"
    );
  }

  return {
    authorizationUrl: payload.data.authorization_url,
    accessCode: payload.data.access_code,
    reference: payload.data.reference,
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<{
  paid: boolean;
  status: string;
  amountMinor: number;
  currency: string;
  providerRef: string;
}> {
  const secretKey = getPaystackSecretKey();
  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.status || !payload?.data) {
    throw new Error(payload?.message ?? "Paystack transaction verification failed");
  }

  return {
    paid: payload.data.status === "success",
    status: String(payload.data.status ?? "unknown"),
    amountMinor: Number(payload.data.amount ?? 0),
    currency: String(payload.data.currency ?? "NGN"),
    providerRef: String(payload.data.id ?? reference),
  };
}

export async function markPaymentAsPaid(input: {
  reference: string;
  providerRef?: string | null;
  actorId?: string;
}) {
  const existing = await prisma.payment.findUnique({
    where: { reference: input.reference },
    include: {
      ticket: {
        select: {
          id: true,
          ticketNumber: true,
          customerId: true,
          platform: { select: { name: true } },
        },
      },
      customer: { select: { id: true, name: true, email: true } },
    },
  });

  if (!existing) return null;
  if (existing.status === "PAID") {
    return existing;
  }

  const paidAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: existing.id },
      data: {
        status: "PAID",
        providerRef: input.providerRef ?? existing.providerRef,
        paidAt,
      },
      include: {
        ticket: {
          select: {
            id: true,
            ticketNumber: true,
            customerId: true,
            platform: { select: { name: true } },
          },
        },
        customer: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.ticketAuditLog.create({
      data: {
        ticketId: existing.ticketId,
        actorId: input.actorId ?? existing.customerId,
        action: "PAYMENT_PAID",
        previousValue: existing.status,
        newValue: "PAID",
        metadataJson: JSON.stringify({
          reference: existing.reference,
          amountMinor: existing.amountMinor,
          currency: existing.currency,
        }),
      },
    });

    return payment;
  });

  await sendPaymentReceiptEmail({
    to: updated.customer.email,
    customerName: updated.customer.name,
    ticketId: updated.ticket.id,
    ticketNumber: updated.ticket.ticketNumber,
    platformName: updated.ticket.platform.name,
    reference: updated.reference,
    amountFormatted: formatMoney(updated.amountMinor, updated.currency),
    description: updated.description,
    paidAt,
  });

  return updated;
}

export interface FinanceFilters {
  from?: string;
  to?: string;
  status?: string;
  currency?: string;
  q?: string;
}

export function parseFinanceFilters(
  params: Record<string, string | string[] | undefined>
): FinanceFilters {
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const clean = (v?: string) =>
    v && v.trim() !== "" && v !== "ALL" ? v.trim() : undefined;

  return {
    from: clean(first(params.from)),
    to: clean(first(params.to)),
    status: clean(first(params.status)),
    currency: clean(first(params.currency)),
    q: clean(first(params.q)),
  };
}

export async function generateFinanceReport(filters: FinanceFilters) {
  const where: Record<string, unknown> = {};
  if (filters.status) where.status = filters.status;
  if (filters.currency) where.currency = filters.currency;

  if (filters.q) {
    where.OR = [
      { reference: { contains: filters.q } },
      { description: { contains: filters.q } },
      { ticket: { ticketNumber: { contains: filters.q } } },
      { customer: { email: { contains: filters.q } } },
    ];
  }

  if (filters.from || filters.to) {
    const createdAt: Record<string, Date> = {};
    if (filters.from) {
      const d = new Date(`${filters.from}T00:00:00.000Z`);
      if (!Number.isNaN(d.getTime())) createdAt.gte = d;
    }
    if (filters.to) {
      const d = new Date(`${filters.to}T23:59:59.999Z`);
      if (!Number.isNaN(d.getTime())) createdAt.lte = d;
    }
    if (Object.keys(createdAt).length > 0) {
      where.createdAt = createdAt;
    }
  }

  const payments = await prisma.payment.findMany({
    where,
    include: {
      ticket: {
        select: {
          id: true,
          ticketNumber: true,
          platform: { select: { name: true } },
        },
      },
      customer: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const paidByCurrency = new Map<string, number>();
  const pendingByCurrency = new Map<string, number>();
  let paidCount = 0;
  let pendingCount = 0;
  let failedOrRefundedCount = 0;

  for (const p of payments) {
    if (p.status === "PAID") {
      paidCount += 1;
      paidByCurrency.set(
        p.currency,
        (paidByCurrency.get(p.currency) ?? 0) + p.amountMinor
      );
    } else if (p.status === "PENDING") {
      pendingCount += 1;
      pendingByCurrency.set(
        p.currency,
        (pendingByCurrency.get(p.currency) ?? 0) + p.amountMinor
      );
    } else {
      failedOrRefundedCount += 1;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalCount: payments.length,
      paidCount,
      pendingCount,
      failedOrRefundedCount,
      paidTotals: Array.from(paidByCurrency.entries()).map(([currency, amountMinor]) => ({
        currency,
        amountMinor,
        formatted: formatMoney(amountMinor, currency),
      })),
      pendingTotals: Array.from(pendingByCurrency.entries()).map(
        ([currency, amountMinor]) => ({
          currency,
          amountMinor,
          formatted: formatMoney(amountMinor, currency),
        })
      ),
    },
    rows: payments.map((p) => ({
      id: p.id,
      reference: p.reference,
      provider: p.provider,
      providerRef: p.providerRef,
      description: p.description,
      amountMinor: p.amountMinor,
      currency: p.currency,
      amountFormatted: formatMoney(p.amountMinor, p.currency),
      status: p.status,
      ticketId: p.ticket.id,
      ticketNumber: p.ticket.ticketNumber,
      platformName: p.ticket.platform.name,
      customerName: p.customer.name,
      customerEmail: p.customer.email,
      paidAt: p.paidAt ? p.paidAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}
