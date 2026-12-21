"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Power } from "lucide-react";
import {
  CATEGORY_LABELS,
  PLATFORM_CATEGORIES,
  type PlatformCategory,
} from "@/lib/constants";

export interface AdminPlatformRow {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  slaHours: number;
  isActive: boolean;
  _count: { tickets: number };
}

export function PlatformsManager({ platforms }: { platforms: AdminPlatformRow[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState<PlatformCategory>("SOCIAL");
  const [slaHours, setSlaHours] = useState("48");
  const [description, setDescription] = useState("");
  const [customFieldLabel, setCustomFieldLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slug || slug === toSlug(name)) {
      setSlug(toSlug(value));
    }
  }

  function toSlug(v: string) {
    return v
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);

    const intakeFields = customFieldLabel.trim()
      ? [
          {
            key: "referenceDetail",
            label: customFieldLabel.trim(),
            type: "text" as const,
            placeholder: "Enter platform-specific detail",
          },
        ]
      : [];

    try {
      const res = await fetch("/api/platforms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          category,
          slaHours: Number(slaHours),
          description,
          intakeFields,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add platform");
      } else {
        setName("");
        setSlug("");
        setDescription("");
        setCustomFieldLabel("");
        router.refresh();
      }
    } catch {
      setError("Network error adding platform");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(platform: AdminPlatformRow) {
    await fetch(`/api/platforms/${platform.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !platform.isActive }),
    });
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">SLA Target</th>
                <th className="px-4 py-3">Tickets</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {platforms.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.description}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {CATEGORY_LABELS[p.category as PlatformCategory] ?? p.category}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.slaHours}h</td>
                  <td className="px-4 py-3 font-medium text-slate-700">{p._count.tickets}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {p.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Add Recovery Platform</h2>
          </div>
          <p className="text-xs text-slate-500">
            Extend Astrovia&apos;s intake portal for new social, messaging, e-commerce, or cloud platforms.
          </p>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Platform Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Snapchat or Discord"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">URL Slug *</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="snapchat"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlatformCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PLATFORM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SLA (Hours)</label>
              <input
                type="number"
                min={4}
                max={336}
                required
                value={slaHours}
                onChange={(e) => setSlaHours(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Description *</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Supported recovery scenarios for this platform"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Optional Custom Intake Question
            </label>
            <input
              type="text"
              value={customFieldLabel}
              onChange={(e) => setCustomFieldLabel(e.target.value)}
              placeholder="e.g., Linked Store / Creator URL"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {creating ? "Adding..." : "Add Platform"}
          </button>
        </form>
      </div>
    </div>
  );
}
