import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { AppNavbar } from "@/components/AppNavbar";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const CORE_SERVICES = [
  {
    title: "Compromised & Hacked Account Recovery",
    description:
      "Rapid triage, incident timeline documentation, and official platform appeal coordination when accounts are hijacked.",
    icon: ShieldAlert,
  },
  {
    title: "Disabled & Suspended Account Appeals",
    description:
      "Structured policy-review case management for Google Workspace, WhatsApp Business, Instagram, Facebook, and TikTok bans.",
    icon: CheckCircle2,
  },
  {
    title: "2FA & Verification Lockout Resolution",
    description:
      "Guided recovery workflows for lost authenticator devices, SIM-swap incidents, and Meta Business Manager access lockouts.",
    icon: KeyRound,
  },
  {
    title: "Impersonation & Brand Protection",
    description:
      "Dedicated tracking for creator and enterprise impersonation takedowns with SLA monitoring and audit-ready reporting.",
    icon: UserCheck,
  },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const platforms = await prisma.platform.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const isStaff = user?.role === "AGENT" || user?.role === "ADMIN";
  const requestTicketHref = !user ? "/login" : "/portal/tickets/new";

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        {/* Hero */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Astrovia Enterprise · Digital Account Recovery &amp; Support
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Professional account recovery services and structured support tracking.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Astrovia Enterprise helps individuals, creators, and businesses recover compromised or
              restricted accounts across Google Account, Facebook, WhatsApp, Instagram, TikTok, and
              more—with transparent SLA tracking and dedicated specialist support.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={isStaff ? "/dashboard" : requestTicketHref}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                {isStaff ? "Open Operations Queue" : "Request Support Ticket"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/track"
                className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Track Existing Ticket
              </Link>
              {!user && (
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Lock className="h-4 w-4" />
                  Admin &amp; Specialist Sign In
                </Link>
              )}
            </div>
          </div>

          <div className="mt-10 grid gap-4 border-t border-slate-100 pt-8 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">SLA &amp; Escalation Tracking</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Automatic SLA deadlines per platform &amp; urgency with real-time milestone updates.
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
                <h2 className="text-sm font-semibold text-slate-900">Transparent Reporting</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Full audit history, Paystack billing receipts, and executive SLA analytics.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Services */}
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Our Recovery &amp; Support Services</h2>
              <p className="mt-1 text-sm text-slate-600">
                End-to-end case handling from initial triage to platform reinstatement.
              </p>
            </div>
            <Link
              href={requestTicketHref}
              className="text-sm font-semibold text-indigo-600 hover:underline"
            >
              Request a Support Ticket →
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">{service.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {service.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Supported Platforms Grid */}
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Supported Recovery Platforms</h2>
              <p className="mt-1 text-sm text-slate-600">
                Select any supported platform to start a structured recovery ticket.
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
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Recovery ready
                  </span>
                  <Link
                    href={requestTicketHref}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Request Ticket →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <span>© {new Date().getFullYear()} Astrovia Enterprise. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href={requestTicketHref} className="hover:text-slate-900">
              Request Support Ticket
            </Link>
            <Link href="/track" className="hover:text-slate-900">
              Track Ticket
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Client Sign In
            </Link>
            <Link href="/admin/login" className="font-medium text-slate-700 hover:text-slate-900">
              Admin Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
