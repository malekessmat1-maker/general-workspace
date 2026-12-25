"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Users } from "lucide-react";

export function JoinTeam({ token, email }: { token: string | null; email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [team, setTeam] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(token ? null : "This invite link isn't complete. Open it again from the email.");

  async function accept() {
    setState("busy");
    setError(null);
    const res = await fetch("/api/teams/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
    const d = (await res?.json().catch(() => ({}))) as { team?: string; error?: string } | undefined;
    if (!res?.ok) {
      setState("idle");
      return setError(d?.error ?? "That didn’t work. Try again.");
    }
    setTeam(d?.team ?? "the team");
    setState("done");
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center">
      <Users className="mx-auto size-6 text-accent-ink" aria-hidden />
      {state === "done" ? (
        <>
          <h1 className="mt-3 font-display text-xl font-semibold">You’re on {team}</h1>
          <p className="mt-1 text-sm text-muted">Shared videos and the team’s brand rules are ready for you.</p>
          <Link href="/team" className="mt-5 inline-flex h-11 items-center rounded-full bg-ink px-5 text-bg">Go to the team</Link>
        </>
      ) : (
        <>
          <h1 className="mt-3 font-display text-xl font-semibold">Join a team on Era</h1>
          <p className="mt-1 text-sm text-muted">You’re signed in as {email}. The invite must be for this address.</p>
          {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
          {token && (
            <button type="button" onClick={() => void accept()} disabled={state === "busy"} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 font-medium text-on-accent disabled:opacity-50">
              {state === "busy" && <Loader2 className="size-4 animate-spin" aria-hidden />} Accept invite
            </button>
          )}
        </>
      )}
    </div>
  );
}
