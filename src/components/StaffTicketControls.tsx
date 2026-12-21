"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Save } from "lucide-react";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/lib/constants";

export interface StaffOption {
  id: string;
  name: string;
  role: string;
}

export function StaffTicketControls({
  ticketId,
  initialStatus,
  initialPriority,
  initialAgentId,
  initialExternalCaseRef,
  staffList,
}: {
  ticketId: string;
  initialStatus: string;
  initialPriority: string;
  initialAgentId: string | null;
  initialExternalCaseRef: string | null;
  staffList: StaffOption[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [assignedAgentId, setAssignedAgentId] = useState(initialAgentId ?? "");
  const [externalCaseRef, setExternalCaseRef] = useState(initialExternalCaseRef ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          priority,
          assignedAgentId: assignedAgentId || null,
          externalCaseRef: externalCaseRef || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update ticket");
      } else {
        setMessage("Case changes saved and logged.");
        router.refresh();
      }
    } catch {
      setError("Network error updating ticket");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
        Case Management
      </h2>

      {message && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="ctrl-status">
          Workflow Status
        </label>
        <select
          id="ctrl-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="ctrl-priority">
          Priority
        </label>
        <select
          id="ctrl-priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="ctrl-agent">
          Assigned Specialist
        </label>
        <select
          id="ctrl-agent"
          value={assignedAgentId}
          onChange={(e) => setAssignedAgentId(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">Unassigned</option>
          {staffList.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name} ({member.role})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="ctrl-ext">
          External Platform Case Ref
        </label>
        <input
          id="ctrl-ext"
          type="text"
          value={externalCaseRef}
          onChange={(e) => setExternalCaseRef(e.target.value)}
          placeholder="e.g., GOOG-994120 or META-88210"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saving ? "Saving..." : "Save Case Changes"}
      </button>
    </form>
  );
}
