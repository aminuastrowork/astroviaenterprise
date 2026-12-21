import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  const platforms = await prisma.platform.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const isStaff = user?.role === "AGENT" || user?.role === "ADMIN";
  const primaryHref = !user ? "/register" : isStaff ? "/dashboard" : "/portal";
  const primaryLabel = !user
    ? "Submit a Recovery Ticket"
    : isStaff
      ? "Open Staff Operations Queue"
      : "Open My Support Portal";

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        {/* Hero */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Astrovia Enterprise Support &amp; Account Recovery
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Structured ticket intake, case tracking, and SLA reporting for digital account recovery.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Manage recovery workflows across Google Account, Facebook, WhatsApp, Instagram,
              TikTok, and emerging platforms. Track official platform appeals, coordinate with
              specialists, and export executive SLA reports in one secure portal.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                {primaryLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <>
                  <Link
                    href="/track"
                    className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Track Existing Ticket
                  </Link>
                  <Link
                    href="/admin/login"
                    className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Staff / Admin Portal
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="mt-10 grid gap-4 border-t border-slate-100 pt-8 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">SLA &amp; Escalation Tracking</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Automatic SLA deadlines per platform &amp; urgency with real-time overdue alerts.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Zero-Credential Policy</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Tracks case references &amp; ownership evidence—never collects passwords or 2FA secrets.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Actionable Reports</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Filterable analytics by platform, issue, agent, and date with CSV &amp; PDF exports.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Supported Platforms Grid */}
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Supported Recovery Platforms</h2>
              <p className="mt-1 text-sm text-slate-600">
                Extensible platform catalog with tailored diagnostic intake questions.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {platforms.length} active recovery workflows
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map((platform) => (
              <div
                key={platform.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{platform.name}</h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {platform.slaHours}h SLA
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{platform.description}</p>
                </div>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Intake &amp; case tracking ready
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
