"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { PlanId } from "@/content/plans";
import { BYOK_BANNER, BYOK_BANNER_PLANS } from "@/lib/claude/credits";

export type OwnKeyState = { allowed: boolean; saved: boolean; hint: string | null; plan?: string | null };

/** Save or remove the customer's own Anthropic API key (Sequence and up). The key is never shown again. */
export function OwnKeyPanel({ state }: { state: OwnKeyState | null }) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!state) return <p className="text-sm text-muted">This can’t be shown right now.</p>;
  if (!state.allowed && !state.saved) {
    return (
      <p className="text-sm text-ink-2">
        Bring your own Anthropic API key and those jobs cost no credits. It’s included with Sequence and above. <Link href="/pricing" className="underline underline-offset-4">See plans</Link>
      </p>
    );
  }

  async function send(method: "POST" | "DELETE") {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/claude/byok", { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? JSON.stringify({ key }) : undefined });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) return setMessage(data.error ?? "That didn’t work. Please try again.");
    setKey("");
    setMessage(method === "POST" ? "Saved. Your next jobs run on your key and cost no credits." : "Removed. Jobs use your credits again.");
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-ink-2">
        {state.saved ? (
          <>Your key ending in <span className="font-mono">{state.hint}</span> is saved. Jobs run on it, cost no credits and don’t count toward your daily export limit. Anthropic bills your account for them.</>
        ) : (
          <>Paste an Anthropic API key and your jobs run on it instead of your credits. Anthropic bills your account for them. We check the key, then store it encrypted; it’s never shown again.</>
        )}
      </p>
      {state.allowed && !state.saved && BYOK_BANNER_PLANS.includes(state.plan as PlanId) && (
        <p className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-medium">{BYOK_BANNER}<span className="block font-normal text-muted">Your plan includes it: jobs on your own Anthropic key use no credits.</span></p>
      )}
      {!state.allowed && state.saved && <p className="text-sm font-medium text-danger">Your plan no longer includes your own key, so jobs use your credits. Upgrade to Sequence or above to use it again.</p>}
      {state.allowed && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void send("POST");
          }}
        >
          <label htmlFor="own-key" className="sr-only">Anthropic API key</label>
          <input
            id="own-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="sk-ant-…"
            className="h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-bg px-3 font-mono text-sm"
          />
          <Button type="submit" variant="primary" disabled={busy || key.trim().length < 20}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : state.saved ? "Replace key" : "Save key"}
          </Button>
        </form>
      )}
      {state.saved && (
        <div>
          <Button variant="ghost" onClick={() => void send("DELETE")} disabled={busy}>Remove my key</Button>
        </div>
      )}
      <p aria-live="polite" className="text-sm">{message}</p>
    </div>
  );
}
