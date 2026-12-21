import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import type { UserRole } from "./constants";
import { prisma } from "./db";
import { sendWelcomeEmail } from "./email";
import { isStaffRole } from "./rbac";

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  name?: string;
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()
  );
}

function getFirebaseAdminAuth(): Auth | null {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  let app: App;
  if (getApps().length > 0) {
    app = getApps()[0];
  } else {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      app = initializeApp({ credential: cert(parsed) });
    } else {
      app = initializeApp();
    }
  }
  return getAuth(app);
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseToken> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    throw new Error("Firebase Admin SDK is not configured on this server");
  }
  const decoded = await adminAuth.verifyIdToken(idToken, true);
  if (!decoded.email) {
    throw new Error("Firebase account must have a verified email address");
  }
  return {
    uid: decoded.uid,
    email: decoded.email.toLowerCase(),
    name: typeof decoded.name === "string" ? decoded.name : undefined,
  };
}

export async function syncFirebaseUserClaims(input: {
  uid: string;
  role: UserRole;
  isActive: boolean;
}): Promise<void> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) return;

  try {
    await adminAuth.setCustomUserClaims(input.uid, { role: input.role });
    await adminAuth.updateUser(input.uid, { disabled: !input.isActive });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.warn("[Firebase Admin] Could not sync user claims:", msg);
  }
}

export async function createFirebaseAuthUser(input: {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
}): Promise<string | null> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) return null;

  const created = await adminAuth.createUser({
    email: input.email,
    password: input.password,
    displayName: input.displayName,
    emailVerified: true,
  });
  await adminAuth.setCustomUserClaims(created.uid, { role: input.role });
  return created.uid;
}

export async function exchangeFirebaseTokenForUser(
  input: {
    idToken: string;
    portalScope?: "customer" | "staff";
    fallbackName?: string;
  },
  verifyFn: (token: string) => Promise<VerifiedFirebaseToken> = verifyFirebaseIdToken
) {
  const verified = await verifyFn(input.idToken);

  let user = await prisma.user.findFirst({
    where: {
      OR: [{ firebaseUid: verified.uid }, { email: verified.email }],
    },
    select: {
      id: true,
      firebaseUid: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!user) {
    // Self-registration is always scoped to CUSTOMER; staff access requires Admin provisioning
    if (input.portalScope === "staff") {
      return {
        user: null,
        error: "Access denied. This account is not authorized for Astrovia staff sign-in.",
        status: 403 as const,
      };
    }

    user = await prisma.user.create({
      data: {
        firebaseUid: verified.uid,
        name:
          input.fallbackName?.trim() ||
          verified.name?.trim() ||
          verified.email.split("@")[0],
        email: verified.email,
        role: "CUSTOMER",
        isActive: true,
      },
      select: {
        id: true,
        firebaseUid: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    await sendWelcomeEmail({
      to: user.email,
      name: user.name,
      role: "CUSTOMER",
    });
  } else if (!user.firebaseUid) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { firebaseUid: verified.uid },
      select: {
        id: true,
        firebaseUid: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });
  }

  if (!user.isActive) {
    return {
      user: null,
      error: "This account has been deactivated. Contact an administrator.",
      status: 403 as const,
    };
  }

  if (input.portalScope === "staff" && !isStaffRole(user.role)) {
    return {
      user: null,
      error: "Access denied. Staff or Administrator role is required.",
      status: 403 as const,
    };
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    },
    error: null,
    status: 200 as const,
  };
}
