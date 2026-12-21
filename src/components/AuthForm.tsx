"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import {
  createGoogleProvider,
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase-client";

export function AuthForm({ mode }: { mode: "login" | "register" | "admin" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const firebaseEnabled = isFirebaseClientConfigured();
  const portalScope = mode === "admin" ? "staff" : "customer";

  function redirectAfterAuth(role?: string) {
    const target = role === "AGENT" || role === "ADMIN" ? "/dashboard" : "/portal";
    router.push(target);
    router.refresh();
  }

  async function exchangeFirebaseSession(idToken: string, fallbackName?: string) {
    const res = await fetch("/api/auth/firebase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, portalScope, fallbackName }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? "Firebase session verification failed");
    }
    redirectAfterAuth(data.user?.role);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const firebaseAuth = getFirebaseClientAuth();

      if (firebaseAuth) {
        if (mode === "register") {
          const cred = await createUserWithEmailAndPassword(
            firebaseAuth,
            email.trim(),
            password
          );
          if (name.trim()) {
            await updateProfile(cred.user, { displayName: name.trim() });
          }
          const idToken = await cred.user.getIdToken();
          await exchangeFirebaseSession(idToken, name.trim());
          return;
        }

        const cred = await signInWithEmailAndPassword(
          firebaseAuth,
          email.trim(),
          password
        );
        const idToken = await cred.user.getIdToken();
        await exchangeFirebaseSession(idToken);
        return;
      }

      // Local fallback auth when Firebase keys are not yet configured
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { name, email, password }
          : { email, password, portalScope };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed");
        setLoading(false);
        return;
      }

      redirectAfterAuth(data.user?.role);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Authentication failed. Please try again.";
      setError(message);
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setNotice(null);
    const firebaseAuth = getFirebaseClientAuth();
    if (!firebaseAuth) {
      setError("Google Sign-In requires Firebase project configuration in .env.");
      return;
    }

    setLoading(true);
    try {
      const result = await signInWithPopup(firebaseAuth, createGoogleProvider());
      const idToken = await result.user.getIdToken();
      await exchangeFirebaseSession(idToken, result.user.displayName ?? undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Google Sign-In failed";
      setError(message);
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setNotice(null);
    const firebaseAuth = getFirebaseClientAuth();
    if (!firebaseAuth) {
      setError("Password reset emails require Firebase Authentication to be configured.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address first, then click Forgot password.");
      return;
    }
    try {
      await sendPasswordResetEmail(firebaseAuth, email.trim());
      setNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send reset email";
      setError(message);
    }
  }

  const isAdminPortal = mode === "admin";

  return (
    <div
      className={`mx-auto w-full max-w-md rounded-2xl border p-8 shadow-sm ${
        isAdminPortal
          ? "border-slate-800 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      <div className="mb-6 flex items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            isAdminPortal ? "bg-amber-500 text-slate-950" : "bg-indigo-600 text-white"
          }`}
        >
          {isAdminPortal ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
        </div>
        <div>
          <h1 className="text-xl font-bold">
            {isAdminPortal
              ? "Admin & Specialist Sign In"
              : mode === "login"
                ? "Client Portal Sign In"
                : "Create Client Account"}
          </h1>
          <p className={`text-xs ${isAdminPortal ? "text-slate-300" : "text-slate-500"}`}>
            {isAdminPortal
              ? "Restricted to authorized Astrovia recovery staff and administrators"
              : mode === "login"
                ? "Access and manage your submitted recovery tickets"
                : "Submit and track account recovery requests securely"}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="name">
              Full Name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Fatima Bello"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        )}

        <div>
          <label
            className={`mb-1 block text-sm font-medium ${
              isAdminPortal ? "text-slate-200" : "text-slate-700"
            }`}
            htmlFor="email"
          >
            {isAdminPortal ? "Staff Email Address" : "Email Address"}
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={isAdminPortal ? "specialist@astrovia.local" : "you@company.com"}
            className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
              isAdminPortal
                ? "border-slate-700 bg-slate-800 text-white focus:border-amber-400 focus:ring-amber-400/20"
                : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500 focus:ring-indigo-500/20"
            }`}
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              className={`block text-sm font-medium ${
                isAdminPortal ? "text-slate-200" : "text-slate-700"
              }`}
              htmlFor="password"
            >
              Password
            </label>
            {mode !== "register" && firebaseEnabled && (
              <button
                type="button"
                onClick={handleForgotPassword}
                className={`text-xs font-medium ${
                  isAdminPortal
                    ? "text-amber-400 hover:text-amber-300"
                    : "text-indigo-600 hover:text-indigo-700"
                }`}
              >
                Forgot password?
              </button>
            )}
          </div>
          <input
            id="password"
            type="password"
            required
            minLength={mode === "register" ? 8 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "register" ? "Minimum 8 characters" : "Enter your password"}
            className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
              isAdminPortal
                ? "border-slate-700 bg-slate-800 text-white focus:border-amber-400 focus:ring-amber-400/20"
                : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500 focus:ring-indigo-500/20"
            }`}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60 ${
            isAdminPortal
              ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
              : "bg-indigo-600 text-white hover:bg-indigo-700"
          }`}
        >
          {loading
            ? "Verifying..."
            : isAdminPortal
              ? "Sign in to Operations Desk"
              : mode === "login"
                ? "Sign in"
                : "Create account & continue"}
        </button>
      </form>

      {firebaseEnabled && (
        <div className="mt-4">
          <div className="relative my-3 flex items-center justify-center">
            <span
              className={`px-2 text-xs ${
                isAdminPortal ? "bg-slate-900 text-slate-400" : "bg-white text-slate-400"
              }`}
            >
              or
            </span>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className={`w-full rounded-lg border px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${
              isAdminPortal
                ? "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Continue with Google (Firebase Auth)
          </button>
        </div>
      )}

      <div
        className={`mt-6 border-t pt-4 text-center text-xs ${
          isAdminPortal ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-600"
        }`}
      >
        {isAdminPortal ? (
          <>
            Looking for the client portal?{" "}
            <Link href="/login" className="font-medium text-amber-400 hover:underline">
              Client Sign In
            </Link>
          </>
        ) : mode === "login" ? (
          <div className="space-y-1.5">
            <div>
              Need to submit a recovery ticket?{" "}
              <Link href="/register" className="font-medium text-indigo-600 hover:underline">
                Create a client account
              </Link>
            </div>
            <div>
              Astrovia team member?{" "}
              <Link href="/admin/login" className="font-medium text-slate-700 hover:underline">
                Staff / Admin Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-indigo-600 hover:underline">
              Sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
