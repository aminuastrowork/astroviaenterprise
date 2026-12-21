import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { syncFirebaseUserClaims } from "@/lib/firebase-admin";
import { requireApiAdmin } from "@/lib/rbac";
import { updateUserSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  const { id } = await context.params;

  try {
    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user update" },
        { status: 400 }
      );
    }

    if (id === adminCheck.user.id) {
      if (parsed.data.isActive === false) {
        return NextResponse.json(
          { error: "You cannot deactivate your own administrator account" },
          { status: 400 }
        );
      }
      if (parsed.data.role && parsed.data.role !== "ADMIN") {
        return NextResponse.json(
          { error: "You cannot remove your own administrator role" },
          { status: 400 }
        );
      }
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const nextRole = (parsed.data.role ?? existing.role) as UserRole;
    const nextActive = parsed.data.isActive ?? existing.isActive;

    const updated = await prisma.user.update({
      where: { id },
      data: { role: nextRole, isActive: nextActive },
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

    if (updated.firebaseUid) {
      await syncFirebaseUserClaims({
        uid: updated.firebaseUid,
        role: nextRole,
        isActive: nextActive,
      });
    }

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
