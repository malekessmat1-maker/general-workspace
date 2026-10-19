"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const statuses = [
  ["queued", "Queued"],
  ["in_production", "In production"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
] as const;

export function AdminStatus({ projectRef, status, deliveryUrl }: { projectRef: string; status: string; deliveryUrl: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(next: string, url?: string) {
    setBusy(true);
    setError(null);
    // Through the server, so delivering a project also deletes its source footage.
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectRef)}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next, deliveryUrl: url ?? null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't save the status.");
    else router.refresh();
  }
  return (
    <div className="grid gap-2">
      <label className="sr-only" htmlFor={`status-${projectRef}`}>Status for {projectRef}</label>
      <select
        id={`status-${projectRef}`}
        defaultValue={status}
        disabled={busy}
        onChange={(e) => save(e.target.value)}
        className="rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3 py-2 text-sm"
      >
        {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const url = String(new FormData(e.currentTarget).get("url") ?? "");
          if (url) save("delivered", url);
        }}
        className="flex gap-2"
      >
        <input name="url" type="url" defaultValue={deliveryUrl ?? ""} placeholder="Delivery link" aria-label={`Delivery link for ${projectRef}`} className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-raised px-3 py-2 text-sm" />
        <button type="submit" disabled={busy} className="rounded-full bg-ink px-3 text-sm text-bg">Deliver</button>
      </form>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
