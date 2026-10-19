"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, Loader2, Mail } from "lucide-react";
import { cn } from "@/lib/cn";
import { isEmail, submitForm } from "@/lib/web3forms";

/**
 * “Get updates by email”: a quiet button that opens into a one-field sign-up. Submissions go to the
 * Era inbox through Web3Forms. `tone` matches the surface it sits on.
 */
export function EmailUpdates({ source, tone = "paper", className, defaultOpen = false }: { source: string; tone?: "paper" | "dark"; className?: string; defaultOpen?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [state, setState] = useState<{ status: "idle" | "sending" | "done" } | { status: "error"; message: string }>({ status: "idle" });
  const dark = tone === "dark";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    if (!isEmail(email)) return setState({ status: "error", message: "Enter a valid email address." });
    setState({ status: "sending" });
    const r = await submitForm("newsletter", { email, source, botcheck: String(form.get("botcheck") ?? "") });
    setState(r.ok ? { status: "done" } : { status: "error", message: r.message });
  }

  if (state.status === "done") {
    return (
      <p role="status" className={cn("flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm", dark ? "bg-white/[0.06] text-white/85" : "bg-surface text-ink-2", className)}>
        <Check className="size-4 text-success" aria-hidden /> You’re on the list — we’ll email you when there’s news.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border px-5 text-[0.9375rem] font-medium transition-colors",
          dark ? "border-white/15 text-white/85 hover:border-white/40 hover:text-white" : "border-line-strong text-ink hover:border-ink",
          className,
        )}
      >
        <Mail className="size-4" aria-hidden /> Get updates by email
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className={cn("grid gap-2", className)}>
      <label htmlFor={`${id}-email`} className={cn("text-sm font-medium", dark ? "text-white/85" : "text-ink")}>
        Product news and updates, straight to your inbox
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus={!defaultOpen}
          placeholder="you@studio.com"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? `${id}-err` : undefined}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-full border px-4 text-[0.9375rem] outline-none",
            dark ? "border-white/15 bg-white/[0.05] text-white placeholder:text-white/40 focus:border-white/50" : "border-line-strong bg-raised text-ink placeholder:text-muted focus:border-[var(--focus)]",
          )}
        />
        <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <button
          type="submit"
          disabled={state.status === "sending"}
          className={cn("inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium disabled:opacity-60", dark ? "bg-white text-black" : "bg-ink text-bg")}
        >
          {state.status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Mail className="size-4" aria-hidden />} Subscribe
        </button>
      </div>
      {state.status === "error" && (
        <p id={`${id}-err`} role="alert" className="text-sm text-danger">{state.message}</p>
      )}
      <p className={cn("text-xs", dark ? "text-white/50" : "text-muted")}>No spam. Unsubscribe any time by replying to any email.</p>
    </form>
  );
}
