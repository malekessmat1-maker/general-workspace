"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

type State = { available: boolean; allowed: boolean };

/**
 * "Let Era's engine learn from my edits": off by default. Hidden until Epoch is connected. Only edits Era's own
 * engine drafted are ever kept, never your footage itself, and turning it off deletes what was kept.
 */
export function EpochLearning() {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/epoch/training", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { available: false, allowed: false }))
      .then((s: State) => setState(s))
      .catch(() => setState({ available: false, allowed: false }));
  }, []);

  if (!state?.available) return null;

  async function toggle() {
    if (!state) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/epoch/training", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowed: !state.allowed }) });
    const data = (await res.json().catch(() => ({}))) as { allowed?: boolean; deleted?: number; error?: string };
    setBusy(false);
    if (!res.ok || typeof data.allowed !== "boolean") return setMessage(data.error ?? "That didn’t work. Please try again.");
    setState({ ...state, allowed: data.allowed });
    setMessage(data.allowed ? "Thanks — your next edits help Era get better." : `Turned off.${data.deleted ? ` ${data.deleted} saved edit${data.deleted === 1 ? " was" : "s were"} deleted.` : ""}`);
  }

  return (
    <div className="frame mt-10 flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl">
        <p className="font-display text-lg font-semibold tracking-tight">Help improve Era’s editor</p>
        <p className="mt-1 text-sm text-muted">
          When Era’s own engine drafts an edit and you change it before exporting, it can learn from what you changed. We keep the
          edit’s timeline and transcript, not your video. Off unless you turn it on; turning it off deletes what was kept.
        </p>
        {message && <p className="mt-2 text-sm text-ink-2" role="status">{message}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={state.allowed}
        aria-label="Let Era’s engine learn from my edits"
        disabled={busy}
        onClick={toggle}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-line transition ${state.allowed ? "bg-ink" : "bg-raised"} disabled:opacity-60`}
      >
        {busy ? <Loader2 className="mx-auto size-4 animate-spin text-muted" aria-hidden /> : <span className={`inline-block size-5 rounded-full bg-bg shadow transition ${state.allowed ? "translate-x-6" : "translate-x-1"}`} />}
      </button>
    </div>
  );
}
