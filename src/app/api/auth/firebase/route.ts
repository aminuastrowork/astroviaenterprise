import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";
import {
  exchangeFirebaseTokenForUser,
  isFirebaseAdminConfigured,
} from "@/lib/firebase-admin";
import { firebaseAuthSchema } from "@/lib/validators";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = firebaseAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid Firebase auth payload" },
        { status: 400 }
      );
    }

    const result = await exchangeFirebaseTokenForUser({
      idToken: parsed.data.idToken,
      portalScope: parsed.data.portalScope,
      fallbackName: parsed.data.fallbackName,
    });

    if (!result.user) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = await signSessionToken({
      sub: result.user.id,
      role: result.user.role,
    });

    const response = NextResponse.json({ user: result.user });
    response.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Firebase authentication failed";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
