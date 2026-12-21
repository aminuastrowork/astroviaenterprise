import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { exchangeFirebaseTokenForUser } from "@/lib/firebase-admin";
import {
  createUserSchema,
  loginSchema,
  trackTicketSchema,
} from "@/lib/validators";

const cleanupEmails: string[] = [];

afterAll(async () => {
  if (cleanupEmails.length > 0) {
    await prisma.user.deleteMany({
      where: { email: { in: cleanupEmails } },
    });
  }
});

describe("Ticket Tracking & Admin Login Validation", () => {
  it("normalizes and validates ticket tracking lookup payloads", () => {
    const valid = trackTicketSchema.safeParse({
      ticketNumber: "ast-2026-0001",
      email: "CLIENT@ASTROVIA.LOCAL",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.ticketNumber).toBe("AST-2026-0001");
      expect(valid.data.email).toBe("client@astrovia.local");
    }

    const invalid = trackTicketSchema.safeParse({
      ticketNumber: "INVALID-1",
      email: "client@astrovia.local",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates portalScope and user provisioning schemas", () => {
    const staffLogin = loginSchema.safeParse({
      email: "agent1@astrovia.local",
      password: "Password123!",
      portalScope: "staff",
    });
    expect(staffLogin.success).toBe(true);

    const newStaff = createUserSchema.safeParse({
      name: "Ibrahim Sani",
      email: "ibrahim@astrovia.local",
      password: "StrongPassword123!",
      role: "AGENT",
    });
    expect(newStaff.success).toBe(true);
  });
});

describe("Firebase Token Exchange & Role Enforcement", () => {
  it("provisions new customer accounts on customer portal sign-in only", async () => {
    const email = `fb-cust-${Date.now()}@example.com`;
    cleanupEmails.push(email);

    const res = await exchangeFirebaseTokenForUser(
      { idToken: "mock-token", portalScope: "customer" },
      async () => ({
        uid: `uid-${Date.now()}`,
        email,
        name: "Firebase Client",
      })
    );

    expect(res.status).toBe(200);
    expect(res.user?.role).toBe("CUSTOMER");
    expect(res.user?.email).toBe(email);
  });

  it("blocks unknown accounts and CUSTOMER accounts from staff portal sign-in", async () => {
    const unknownRes = await exchangeFirebaseTokenForUser(
      { idToken: "mock-token", portalScope: "staff" },
      async () => ({
        uid: `uid-unknown-${Date.now()}`,
        email: `stranger-${Date.now()}@example.com`,
        name: "Stranger",
      })
    );
    expect(unknownRes.status).toBe(403);
    expect(unknownRes.user).toBeNull();

    const custEmail = `fb-nonstaff-${Date.now()}@example.com`;
    cleanupEmails.push(custEmail);
    await prisma.user.create({
      data: {
        name: "Regular Client",
        email: custEmail,
        role: "CUSTOMER",
        isActive: true,
      },
    });

    const custStaffAttempt = await exchangeFirebaseTokenForUser(
      { idToken: "mock-token", portalScope: "staff" },
      async () => ({
        uid: `uid-cust-${Date.now()}`,
        email: custEmail,
      })
    );
    expect(custStaffAttempt.status).toBe(403);
    expect(custStaffAttempt.user).toBeNull();
  });

  it("permits active ADMIN/AGENT accounts on staff portal and links firebaseUid", async () => {
    const staffEmail = `fb-admin-${Date.now()}@astrovia.local`;
    const uid = `uid-admin-${Date.now()}`;
    cleanupEmails.push(staffEmail);

    await prisma.user.create({
      data: {
        name: "Test Admin",
        email: staffEmail,
        role: "ADMIN",
        isActive: true,
      },
    });

    const res = await exchangeFirebaseTokenForUser(
      { idToken: "mock-token", portalScope: "staff" },
      async () => ({
        uid,
        email: staffEmail,
      })
    );

    expect(res.status).toBe(200);
    expect(res.user?.role).toBe("ADMIN");

    const updated = await prisma.user.findUnique({ where: { email: staffEmail } });
    expect(updated?.firebaseUid).toBe(uid);
  });
});
