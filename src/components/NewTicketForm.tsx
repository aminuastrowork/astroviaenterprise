"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, ShieldAlert, Send } from "lucide-react";
import {
  ISSUE_TYPES,
  ISSUE_TYPE_LABELS,
  PRIORITY_LABELS,
  TICKET_PRIORITIES,
  parseIntakeFields,
} from "@/lib/constants";

export interface PlatformOption {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  slaHours: number;
  intakeFieldsJson: string;
}

export function NewTicketForm({
  platforms,
  isStaff,
}: {
  platforms: PlatformOption[];
  isStaff: boolean;
}) {
  const router = useRouter();
  const [platformId, setPlatformId] = useState(platforms[0]?.id ?? "");
  const [issueType, setIssueType] = useState<(typeof ISSUE_TYPES)[number]>("HACKED");
  const [affectedIdentifier, setAffectedIdentifier] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [externalCaseRef, setExternalCaseRef] = useState("");
  const [priority, setPriority] = useState<(typeof TICKET_PRIORITIES)[number]>("MEDIUM");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [platformData, setPlatformData] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedPlatform = useMemo(
    () => platforms.find((p) => p.id === platformId) ?? platforms[0],
    [platforms, platformId]
  );

  const intakeFields = useMemo(
    () => (selectedPlatform ? parseIntakeFields(selectedPlatform.intakeFieldsJson) : []),
    [selectedPlatform]
  );

  function handlePlatformSelect(nextId: string) {
    setPlatformId(nextId);
    setPlatformData({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformId,
          issueType,
          affectedIdentifier,
          contactPhone,
          externalCaseRef,
          priority,
          summary,
          description,
          platformData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create support ticket");
        setSubmitting(false);
        return;
      }

      const targetBase = isStaff ? "/dashboard/tickets" : "/portal/tickets";
      router.push(`${targetBase}/${data.ticket.id}`);
      router.refresh();
    } catch {
      setError("Network error submitting ticket. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Security Rule: Never share passwords, PINs, or 2FA backup codes</p>
          <p className="mt-0.5 text-xs text-amber-800">
            Astrovia Enterprise tracks recovery timelines, platform reference IDs, and ownership
            evidence. Our team will never ask for your account password or one-time verification codes.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Platform Selector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">1. Select Platform</h2>
        <p className="mt-1 text-xs text-slate-500">
          Choose the service requiring account recovery or dispute support.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {platforms.map((p) => {
            const active = p.id === selectedPlatform?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePlatformSelect(p.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                <div className="mt-1 text-[11px] text-slate-500">SLA target: {p.slaHours}h</div>
              </button>
            );
          })}
        </div>

        {selectedPlatform && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {selectedPlatform.description}
          </p>
        )}
      </section>

      {/* Core Case Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">2. Account &amp; Incident Details</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="issueType">
              Issue Category *
            </label>
            <select
              id="issueType"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value as (typeof ISSUE_TYPES)[number])}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ISSUE_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="priority">
              Urgency / Priority *
            </label>
            <select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as (typeof TICKET_PRIORITIES)[number])}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium text-slate-700"
              htmlFor="affectedIdentifier"
            >
              Affected Email, Phone, or @Handle *
            </label>
            <input
              id="affectedIdentifier"
              type="text"
              required
              value={affectedIdentifier}
              onChange={(e) => setAffectedIdentifier(e.target.value)}
              placeholder="e.g., name@gmail.com, @username, or +234..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="contactPhone">
              Reachable Contact Phone (Optional)
            </label>
            <input
              id="contactPhone"
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+234 800 000 0000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              className="mb-1 block text-sm font-medium text-slate-700"
              htmlFor="externalCaseRef"
            >
              Official Platform Appeal / Case ID (Optional)
            </label>
            <input
              id="externalCaseRef"
              type="text"
              value={externalCaseRef}
              onChange={(e) => setExternalCaseRef(e.target.value)}
              placeholder="If you already submitted an official appeal (e.g., Google, Meta, TikTok ticket ID)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>
      </section>

      {/* Dynamic Platform-Specific Questions */}
      {intakeFields.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            3. {selectedPlatform?.name} Diagnostic Details
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Platform-specific context helps recovery specialists triage faster.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {intakeFields.map((field) => (
              <div key={field.key}>
                <label
                  className="mb-1 block text-sm font-medium text-slate-700"
                  htmlFor={`pf-${field.key}`}
                >
                  {field.label}
                  {field.required ? " *" : ""}
                </label>
                {field.type === "select" ? (
                  <select
                    id={`pf-${field.key}`}
                    required={field.required}
                    value={platformData[field.key] ?? ""}
                    onChange={(e) =>
                      setPlatformData((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">Select an option...</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`pf-${field.key}`}
                    type={field.type}
                    required={field.required}
                    value={platformData[field.key] ?? ""}
                    onChange={(e) =>
                      setPlatformData((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder ?? ""}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                )}
                {field.helpText && (
                  <p className="mt-1 text-xs text-slate-500">{field.helpText}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Summary & Narrative */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          {intakeFields.length > 0 ? "4." : "3."} Incident Summary &amp; Timeline
        </h2>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="summary">
              Short Case Title *
            </label>
            <input
              id="summary"
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g., Instagram creator account compromised via phishing link"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="description">
              Detailed Incident Timeline *
            </label>
            <textarea
              id="description"
              required
              minLength={15}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe when access was lost, any suspicious emails/notifications received, and what official recovery steps you have tried so far."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {submitting ? "Submitting Ticket..." : "Submit Recovery Ticket"}
        </button>
      </div>
    </form>
  );
}
