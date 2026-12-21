import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { buildFinanceCsv } from "@/lib/csv";
import {
  formatMoney,
  generateFinanceReport,
  toMinorUnits,
  verifyPaystackWebhookSignature,
} from "@/lib/payments";
import { createPaymentSchema } from "@/lib/validators";

describe("Paystack & Finance Helpers", () => {
  it("converts major currency amounts cleanly to minor units and formats totals", () => {
    expect(toMinorUnits(25000.5)).toBe(2500050);
    expect(formatMoney(3500000, "NGN")).toContain("35,000.00");
    expect(formatMoney(12500, "USD")).toContain("125.00");
  });

  it("validates payment invoice payloads", () => {
    expect(
      createPaymentSchema.safeParse({
        amountMajor: 15000,
        currency: "NGN",
        description: "Account recovery triage fee",
      }).success
    ).toBe(true);

    expect(
      createPaymentSchema.safeParse({
        amountMajor: -500,
        currency: "NGN",
        description: "Invalid negative",
      }).success
    ).toBe(false);
  });

  it("verifies Paystack HMAC-SHA512 webhook signatures strictly", () => {
    const secret = "sk_test_astrovia_secret_key";
    const body = JSON.stringify({
      event: "charge.success",
      data: { reference: "AST-PAY-2026-0001", amount: 3500000, currency: "NGN" },
    });
    const validSig = crypto
      .createHmac("sha512", secret)
      .update(body)
      .digest("hex");

    expect(verifyPaystackWebhookSignature(body, validSig, secret)).toBe(true);
    expect(verifyPaystackWebhookSignature(body, "invalid-sig", secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(body, null, secret)).toBe(false);
  });

  it("exports formula-safe CSV for the Admin Finance ledger", () => {
    const csv = buildFinanceCsv([
      {
        reference: "AST-PAY-2026-0001",
        ticketNumber: "AST-2026-0003",
        platformName: "Instagram",
        customerName: "=Chidi",
        customerEmail: "chidi@example.com",
        description: "Recovery Fee",
        provider: "PAYSTACK",
        providerRef: "PSK_123",
        currency: "NGN",
        amountFormatted: "NGN 35,000.00",
        status: "PAID",
        paidAt: "2026-12-21T10:00:00.000Z",
        createdAt: "2026-12-21T09:00:00.000Z",
      },
    ]);

    expect(csv).toContain("Payment Reference,Ticket Number,Platform");
    expect(csv).toContain("'=Chidi");
  });

  it("aggregates finance ledger KPIs from seeded payments", async () => {
    const report = await generateFinanceReport({});
    expect(report.summary.totalCount).toBeGreaterThanOrEqual(2);
    expect(report.summary.paidCount).toBeGreaterThanOrEqual(1);
    expect(report.summary.pendingCount).toBeGreaterThanOrEqual(1);
  });
});
