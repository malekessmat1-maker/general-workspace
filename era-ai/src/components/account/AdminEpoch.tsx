"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

type Mode = "off" | "shadow" | "on";

/** Put one customer on a planner mode (or back on the default) to try Epoch on real accounts first. */
export function AdminEpochUser() {
  const [customer, setCustomer] = useState("");
  const [mode, setMode] = useState<Mode | "default">("shadow");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/epoch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer, mode: mode === "default" ? null : mode }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; mode?: Mode | null };
    setBusy(false);
    setMessage(res.ok ? `Saved: ${customer} is now on ${data.mode ?? "the default mode"}.` : data.error ?? "That didn’t work.");
  }

  return (
    <div className="frame mt-8 bg-surface p-5">
      <p className="font-display text-lg font-semibold tracking-tight">One customer’s planner</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder="Email or account id"
          aria-label="Customer email or account id"
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 text-sm"
        />
        <select value={mode} onChange={(e) => setMode(e.target.value as Mode | "default")} aria-label="Planner mode" className="rounded-md border border-line bg-bg px-3 py-2 text-sm">
          <option value="default">Default (EPOCH_MODE)</option>
          <option value="off">Off — Claude only</option>
          <option value="shadow">Shadow — Claude plans, Epoch compared</option>
          <option value="on">On — Epoch plans, Claude fallback</option>
        </select>
        <Button type="button" variant="ink" onClick={save} disabled={busy || customer.trim().length < 3}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
      {message && <p className="mt-3 text-sm text-ink-2" role="status">{message}</p>}
    </div>
  );
}
