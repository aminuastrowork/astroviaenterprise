import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateTicketReport } from "@/lib/reports";

describe("Authentication & Token Integrity", () => {
  it("hashes and verifies passwords properly", async () => {
    const hash = await hashPassword("AstroviaSecure99!");
    expect(hash).not.toBe("AstroviaSecure99!");
    expect(await verifyPassword("AstroviaSecure99!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens and rejects tampering", async () => {
    const token = await signSessionToken({ sub: "user_123", role: "AGENT" });
    const verified = await verifySessionToken(token);
    expect(verified).toEqual({ userId: "user_123", role: "AGENT" });

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});

describe("Database & Reporting Integration", () => {
  it("contains core seeded recovery platforms", async () => {
    const platforms = await prisma.platform.findMany({
      where: { isActive: true },
      select: { slug: true },
    });
    const slugs = new Set(platforms.map((p) => p.slug));

    expect(slugs.has("google-account")).toBe(true);
    expect(slugs.has("facebook")).toBe(true);
    expect(slugs.has("whatsapp")).toBe(true);
    expect(slugs.has("instagram")).toBe(true);
    expect(slugs.has("tiktok")).toBe(true);
    expect(slugs.has("other")).toBe(true);
  });

  it("generates structured ticket & SLA summary reports", async () => {
    const report = await generateTicketReport({});
    expect(report.summary.totalCount).toBeGreaterThanOrEqual(5);
    expect(report.byPlatform.length).toBeGreaterThanOrEqual(4);
    expect(report.rows.length).toBe(report.summary.totalCount);
  });
});
