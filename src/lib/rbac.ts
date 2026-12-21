import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "./auth";

export function isStaffRole(role: string): boolean {
  return role === "AGENT" || role === "ADMIN";
}

export function isAdminRole(role: string): boolean {
  return role === "ADMIN";
}

export function canAccessTicket(
  user: Pick<SessionUser, "id" | "role">,
  ticket: { customerId: string }
): boolean {
  if (isStaffRole(user.role)) return true;
  return ticket.customerId === user.id;
}

export function canViewComment(
  user: Pick<SessionUser, "role">,
  comment: { visibility: string }
): boolean {
  if (isStaffRole(user.role)) return true;
  return comment.visibility === "PUBLIC";
}

export async function requireApiAuth(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requireApiStaff(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const auth = await requireApiAuth();
  if (auth.error) return auth;
  if (!isStaffRole(auth.user.role)) {
    return {
      user: null,
      error: NextResponse.json({ error: "Staff access required" }, { status: 403 }),
    };
  }
  return auth;
}

export async function requireApiAdmin(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const auth = await requireApiAuth();
  if (auth.error) return auth;
  if (!isAdminRole(auth.user.role)) {
    return {
      user: null,
      error: NextResponse.json({ error: "Administrator access required" }, { status: 403 }),
    };
  }
  return auth;
}
