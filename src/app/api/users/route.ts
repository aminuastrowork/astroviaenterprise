import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import type { UserRole } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/email";
import {
  createFirebaseAuthUser,
  isFirebaseAdminConfigured,
} from "@/lib/firebase-admin";
import { requireApiAdmin } from "@/lib/rbac";
import { createUserSchema } from "@/lib/validators";

export async function GET() {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  const users = await prisma.user.findMany({
    select: {
      id: true,
      firebaseUid: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      _count: { select: { submittedTickets: true, assignedTickets: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    let firebaseUid: string | null = null;
    if (isFirebaseAdminConfigured()) {
      firebaseUid = await createFirebaseAuthUser({
        email: parsed.data.email,
        password: parsed.data.password,
        displayName: parsed.data.name,
        role: parsed.data.role as UserRole,
      });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        firebaseUid,
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: parsed.data.role,
        isActive: true,
      },
      select: {
        id: true,
        firebaseUid: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await sendWelcomeEmail({
      to: user.email,
      name: user.name,
      role: user.role as UserRole,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
