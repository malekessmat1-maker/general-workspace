"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuthClient } from "@/lib/auth/client";
import { forgetNotes } from "@/lib/chat-notes";

const CONFIRM = "delete my account"; // what DELETE /api/me asks for

/** What this browser still remembers of the customer: drafts and unsent requests. The light or dark choice may stay. */
function forgetHere() {
  try {
    sessionStorage.clear();
    for (const key of Object.keys(localStorage)) if (key !== "era-theme") localStorage.removeItem(key);
  } catch {
    // storage is switched off: nothing was kept
  }
}

/** Settings → Security: the account and everything in it, gone for good. Two steps, and the second is typed. */
export function DeleteAccount() {
  const auth = useAuthClient();
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; plan: boolean } | null>(null);
  const field = useId();
  const input = useRef<HTMLInputElement>(null);
  const sure = typed.trim().toLowerCase().replace(/\s+/g, " ") === CONFIRM;

  async function go(e: FormEvent) {
    e.preventDefault();
    if (!sure) return input.current?.focus();
    setBusy(true);
    setProblem(null);
    const res = await fetch("/api/me", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: CONFIRM }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { error?: string; code?: string } | null;
    if (!res?.ok) {
      setBusy(false);
      setProblem({ text: data?.error ?? "We couldn’t reach Era. Check your connection and try again.", plan: data?.code === "subscription_active" });
      return;
    }
    forgetNotes(localStorage);
    await auth.signOutEverywhere().catch(() => undefined);
    forgetHere();
    window.location.replace("/login?gone=1"); // a fresh page: nothing of the account is left in this one
  }

  return (
    <div className="grid max-w-xl gap-5 text-[0.9375rem]">
      <div className="grid gap-3 text-ink-2">
        <p>This removes, right away and for good:</p>
        <ul className="grid list-disc gap-1.5 ps-5">
          <li>your edits and every version of them</li>
          <li>the videos, photos and clips you uploaded, and what was heard and read in them</li>
          <li>your styles, your saved words and your recorded voice</li>
          <li>your name, your email address and your sign-in, on every device</li>
        </ul>
        <p>An edit that is being made is stopped. Receipts stay, because accounting law asks for them, but without your name.</p>
        <p>
          Download the videos you want to keep first.{" "}
          <Link href="/genesis" className="font-medium text-ink underline underline-offset-4">
            Open my videos
          </Link>
        </p>
      </div>
      {asking ? (
        <form onSubmit={go} className="grid gap-4" aria-busy={busy || undefined}>
          <div>
            <label htmlFor={field} className="mb-1.5 block text-sm font-medium">
              Type “{CONFIRM}” to go on
            </label>
            <input
              id={field}
              ref={input}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={busy}
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full max-w-md rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3.5 py-3 transition-colors duration-[var(--dur-fast)] hover:border-ink/40 focus:border-[var(--focus)]"
            />
          </div>
          <div aria-live="polite" className="text-sm">
            {problem ? (
              <p role="alert" className="text-danger">
                {problem.text}{" "}
                {problem.plan ? (
                  <Link href="/settings?tab=billing" className="font-medium underline underline-offset-4">
                    Open billing
                  </Link>
                ) : null}
              </p>
            ) : busy ? (
              <p className="text-ink-2">Everything is being deleted. This can take a minute; please keep this page open.</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="danger" disabled={busy || !sure} aria-busy={busy || undefined}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {busy ? "Deleting…" : "Delete everything"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setAsking(false);
                setTyped("");
                setProblem(null);
              }}
            >
              Keep my account
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="danger" onClick={() => setAsking(true)} className="w-fit">
          Delete my account
        </Button>
      )}
    </div>
  );
}
