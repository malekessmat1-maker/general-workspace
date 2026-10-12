"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

/** Billing: shows auto-refill and lets the customer turn it off or back on. */
export function AutoRefillToggle({ status }: { status: { product: string; active: boolean; lastError: string | null; lastChargedAt: string | null } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!status) {
    return <p className="text-sm text-muted">Auto-refill is off. Choose “Auto-refill” when you buy a pack and we’ll buy the same pack again when your credits run out.</p>;
  }
  async function set(active: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/auto-refill", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active }) });
      const data = (await res.json()) as { error?: string; refill?: string };
      if (!res.ok) setError(data.error ?? "Couldn't change it.");
      else if (data.refill === "failed") setError("We couldn't charge your card, so auto-refill stays off. Buy a pack with auto-refill to use a new card.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="flex items-center gap-2 font-medium"><RefreshCw className="size-4 text-accent-ink" aria-hidden /> Auto-refill: {status.active ? "on" : "off"} · {status.product}</p>
        <p className="mt-1 text-sm text-muted">
          {status.active ? "When your credits run out, we buy this pack again on your saved card." : status.lastError ? `Turned off after a payment problem (${status.lastError}).` : "Your saved card won’t be charged."}
          {status.lastChargedAt ? ` Last refill: ${new Date(status.lastChargedAt).toLocaleDateString()}.` : ""}
        </p>
        {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      </div>
      <button type="button" disabled={busy} onClick={() => void set(!status.active)} className="h-10 shrink-0 rounded-full border border-line-strong px-4 text-sm disabled:opacity-50">
        {busy ? "Saving…" : status.active ? "Turn off" : "Turn back on"}
      </button>
    </div>
  );
}
