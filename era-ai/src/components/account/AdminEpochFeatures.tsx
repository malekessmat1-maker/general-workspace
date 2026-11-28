"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EPOCH_FEATURES, FEATURE_NEEDS, type EpochFeature } from "@/lib/epoch/features";

const LABELS: Record<EpochFeature, string> = {
  voice: "Voice — clone your own voice, speech in it",
  dub: "Dub — another language in your own voice",
  lipsync: "Lip sync — on top of a dub",
  languages: "Languages — Epoch’s language list",
  export: "Export — render through Epoch (beside Era’s render)",
  editing: "Editing — style library, brand kit, music, caption placement, takes",
  // Motion (/motion). Saving these per customer needs the database's feature list updated first; EPOCH_FEATURES works now.
  explainer: "Motion: Explainer — prompt to scenes, scene strip, chat edits",
  camera: "Motion: Animate a photo — camera moves on stills and clips",
  sketch: "Motion: Sketch to video — drawn on, stroke by stroke",
  vfx: "Motion: Effects — one-click looks and hits",
  sketch_footage: "Motion: Sketch to realistic footage (shows “coming soon” only)",
  ai_effects: "Motion: AI effects (shows “coming soon” only)",
  ai_characters: "Motion: AI characters (shows “coming soon” only)",
};

/** One customer's Epoch features: the default (EPOCH_FEATURES) or their own list. */
export function AdminEpochFeatures({ defaults }: { defaults: readonly EpochFeature[] }) {
  const [customer, setCustomer] = useState("");
  const [useDefault, setUseDefault] = useState(true);
  const [picked, setPicked] = useState<EpochFeature[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function look() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/admin/epoch/features?customer=${encodeURIComponent(customer.trim())}`, { cache: "no-store" });
    const d = (await res.json().catch(() => ({}))) as { error?: string; mode?: string | null; features?: EpochFeature[] | null };
    setBusy(false);
    if (!res.ok) return setMessage(d.error ?? "That didn’t work.");
    setUseDefault(d.features === null || d.features === undefined);
    setPicked(d.features ?? []);
    setMessage(`Mode: ${d.mode ?? "default (EPOCH_MODE)"} · features: ${d.features ? d.features.join(", ") || "none" : "default"}.`);
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/epoch/features", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer: customer.trim(), features: useDefault ? null : picked }),
    });
    const d = (await res.json().catch(() => ({}))) as { error?: string; features?: EpochFeature[] | null };
    setBusy(false);
    setMessage(res.ok ? `Saved: ${customer.trim()} → ${d.features ? d.features.join(", ") || "none" : "the default"}.` : d.error ?? "That didn’t work.");
  }

  const missing = (f: EpochFeature) => FEATURE_NEEDS[f].filter((n) => !picked.includes(n));

  return (
    <div className="frame mt-8 bg-surface p-5">
      <p className="font-display text-lg font-semibold tracking-tight">One customer’s features</p>
      <p className="mt-1 text-sm text-muted">
        Default (EPOCH_FEATURES): {defaults.length ? defaults.join(", ") : "none"}. A feature also needs the customer’s mode to be shadow or on.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Email or account id" aria-label="Customer email or account id"
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 text-sm" />
        <Button type="button" variant="outline" onClick={look} disabled={busy || customer.trim().length < 3}>Look up</Button>
      </div>
      <fieldset className="mt-4 space-y-2 text-sm">
        <legend className="sr-only">Features</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={useDefault} onChange={(e) => setUseDefault(e.target.checked)} /> Follow the default
        </label>
        {EPOCH_FEATURES.map((f) => (
          <label key={f} className={`flex items-start gap-2 ${useDefault ? "opacity-50" : ""}`}>
            <input type="checkbox" disabled={useDefault} checked={picked.includes(f)} className="mt-1"
              onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f] : p.filter((x) => x !== f)))} />
            <span>
              {LABELS[f]}
              {!useDefault && picked.includes(f) && missing(f).length > 0 && <span className="text-danger"> — also needs {missing(f).join(", ")}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="button" variant="ink" className="mt-4" onClick={save} disabled={busy || customer.trim().length < 3}>{busy ? "Saving…" : "Save features"}</Button>
      {message && <p className="mt-3 text-sm text-ink-2" role="status">{message}</p>}
    </div>
  );
}
