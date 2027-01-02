"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, Loader2, Send } from "lucide-react";
import { cn } from "@/lib/cn";
import { isEmail, submitForm } from "@/lib/web3forms";

const topics = ["A project or delivery", "Credits & billing", "My account", "Era for Creators", "Something else"] as const;

/** Support request, delivered to the Era inbox through Web3Forms. */
export function SupportForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const id = useId();
  const [topic, setTopic] = useState<(typeof topics)[number]>(topics[0]);
  const [state, setState] = useState<{ status: "idle" | "sending" | "done" } | { status: "error"; message: string }>({ status: "idle" });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    if (!isEmail(get("email"))) return setState({ status: "error", message: "Enter a valid email so we can reply." });
    if (get("message").length < 10) return setState({ status: "error", message: "Tell us a little more (at least 10 characters)." });
    setState({ status: "sending" });
    const r = await submitForm("support", {
      name: get("name"),
      email: get("email"),
      topic,
      project: get("project"),
      message: get("message"),
      botcheck: get("botcheck"),
    });
    setState(r.ok ? { status: "done" } : { status: "error", message: r.message });
  }

  if (state.status === "done") {
    return (
      <div role="status" className="frame flex flex-col items-center bg-surface px-6 py-14 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-success/15"><Check className="size-5 text-success" aria-hidden /></span>
        <p className="mt-4 font-display text-2xl font-semibold tracking-tight">Message sent</p>
        <p className="mt-2 max-w-sm text-muted">We read every message and usually reply within one working day, to the email you gave us.</p>
      </div>
    );
  }

  const input = "w-full rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3.5 py-3 text-base sm:text-[0.9375rem] placeholder:text-muted outline-none focus:border-[var(--focus)]";
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-name`}>
          Name <span className="sr-only">(optional)</span>
          <input id={`${id}-name`} name="name" autoComplete="name" className={input} placeholder="Your name" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-email`}>
          Email
          <input id={`${id}-email`} name="email" type="email" required autoComplete="email" defaultValue={defaultEmail} className={input} placeholder="you@studio.com" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What’s it about?</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => setTopic(t)}
              className={cn("h-9 rounded-full border px-3.5 text-sm transition-colors", topic === t ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink")}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-project`}>
        <span>Project reference <span className="font-normal text-muted">(optional, e.g. ERA-7K2QXM)</span></span>
        <input id={`${id}-project`} name="project" maxLength={20} className={cn(input, "font-mono uppercase")} placeholder="ERA-" />
      </label>
      <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-message`}>
        Message
        <textarea id={`${id}-message`} name="message" rows={6} required maxLength={5000} className={cn(input, "resize-y")} placeholder="How can we help?" />
      </label>
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div aria-live="polite">{state.status === "error" && <p role="alert" className="text-sm text-danger">{state.message}</p>}</div>
      <button type="submit" disabled={state.status === "sending"} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-7 text-[0.9375rem] font-medium text-bg disabled:opacity-60 sm:justify-self-start">
        {state.status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Send message
      </button>
    </form>
  );
}
