"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, Search, ShieldCheck } from "lucide-react";
import { IssueBadge, PriorityBadge, SlaBadge, StatusBadge } from "./Badges";
import { TicketProgressStepper } from "./TicketProgressStepper";

interface TrackingResult {
  ticketNumber: string;
  platformName: string;
  issueType: string;
  priority: string;
  status: string;
  summary: string;
  externalCaseRef: string | null;
  assignedStatus: string;
  isOverdue: boolean;
  slaDueAt: string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function TicketTrackerClient() {
  const [ticketNumber, setTicketNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResult | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/tickets/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketNumber, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to locate ticket");
      } else {
        setResult(data.tracking);
      }
    } catch {
      setError("Network error checking ticket status.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleLookup}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="track-number"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Ticket Number *
            </label>
            <input
              id="track-number"
              type="text"
              required
              value={ticketNumber}
              onChange={(e) => setTicketNumber(e.target.value)}
              placeholder="e.g., AST-2026-0001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
            />
          </div>

          <div>
            <label
              htmlFor="track-email"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Account Email *
            </label>
            <input
              id="track-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? "Checking..." : "Track Ticket"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {result && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-indigo-600">
                  {result.ticketNumber}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {result.platformName}
                </span>
                <IssueBadge issueType={result.issueType} />
              </div>
              <h2 className="mt-2 text-lg font-bold text-slate-900">{result.summary}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={result.status} />
              <PriorityBadge priority={result.priority} />
              <SlaBadge overdue={result.isOverdue} />
            </div>
          </div>

          <TicketProgressStepper status={result.status} />

          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium text-slate-500">Assignment Status</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{result.assignedStatus}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Official Platform Ref</dt>
              <dd className="mt-0.5 font-mono text-slate-900">
                {result.externalCaseRef || "Pending submission"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">SLA Target</dt>
              <dd className="mt-0.5 text-slate-900">
                {new Date(result.slaDueAt).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Last Updated</dt>
              <dd className="mt-0.5 text-slate-900">
                {new Date(result.updatedAt).toLocaleString()}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              For privacy, incident descriptions, uploaded evidence, and messages require sign-in.
            </span>
            <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
              Sign in to view full case thread →
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
