"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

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
    const { error } = await supabaseBrowser().rpc("admin_set_project_status", { p_ref: projectRef, p_status: next, p_delivery_url: url ?? null });
    setBusy(false);
    if (error) setError(error.message);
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
