"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Check, KeyRound, Loader2 } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { isEmail, submitForm } from "@/lib/web3forms";
import { ParticleGlobe } from "./ParticleGlobe";
import { Starfield } from "./Starfield";

function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/early-access") ? v : "/";
}

/** The early-access page: join the waitlist by email, or enter an access code to get in. */
export function EarlyAccess() {
  const router = useRouter();
  const params = useSearchParams();
  const id = useId();
  const [join, setJoin] = useState<{ status: "idle" | "sending" | "done" } | { status: "error"; message: string }>({ status: "idle" });
  const [code, setCode] = useState<{ status: "idle" | "checking" | "ok" } | { status: "error"; message: string }>({ status: "idle" });

  async function onJoin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    if (!isEmail(email)) return setJoin({ status: "error", message: "Enter a valid email address." });
    setJoin({ status: "sending" });
    const botcheck = String(f.get("botcheck") ?? "");
    const r = await submitForm("early-access", { email, source: "Early access page", botcheck });
    if (r.ok) {
      // Welcome email from contact@eraai.live. Best effort: the sign-up already went through.
      void fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, botcheck }) }).catch(() => undefined);
    }
    setJoin(r.ok ? { status: "done" } : { status: "error", message: r.message });
  }

  async function onCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    if (!value) return setCode({ status: "error", message: "Enter your access code." });
    setCode({ status: "checking" });
    try {
      const res = await fetch("/api/early-access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: value }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setCode({ status: "error", message: data.error ?? "That code isn’t right." });
      setCode({ status: "ok" });
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch {
      setCode({ status: "error", message: "We couldn’t reach the server. Try again." });
    }
  }

  return (
    <div className="creators fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden">
      <Starfield />
      <div aria-hidden className="pointer-events-none fixed inset-x-[-30%] bottom-[-60%] h-[95%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,90,31,0.7),rgba(255,90,31,0.18)_58%,transparent)] blur-2xl" />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo className="text-white" />
        <a href="#join" className="inline-flex h-10 items-center rounded-full border border-white/12 bg-white/[0.06] px-4 text-sm font-medium text-white/90 hover:bg-white/10">Join waitlist</a>
      </header>

      <main className="relative flex min-h-[calc(100svh-80px)] flex-col items-center px-5 pb-10 pt-[8vh] text-center">
        <p className="cr-rise font-mono text-[11px] tracking-[0.22em] text-[#FF8A5C]">EARLY ACCESS</p>
        <h1 className="cr-rise mt-5 max-w-2xl font-display text-[clamp(2.4rem,6vw,4.25rem)] font-medium leading-[1.05] tracking-[-0.035em]" style={{ animationDelay: "80ms" }}>
          Get early access to Era
        </h1>
        <p className="cr-rise mt-4 max-w-md text-[0.9375rem] leading-relaxed text-white/60" style={{ animationDelay: "160ms" }}>
          Join the waitlist to get early access to the AI editing system for creators and agencies — and edit with your own style from day one.
        </p>

        <div id="join" className="cr-rise mt-8 w-full max-w-md scroll-mt-24" style={{ animationDelay: "240ms" }}>
          {join.status === "done" ? (
            <p role="status" className="flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-5 py-3 text-sm">
              <Check className="size-4 text-[#FF8A5C]" aria-hidden /> You’re on the list. We’ll email you when your access is ready.
            </p>
          ) : (
            <form onSubmit={onJoin} noValidate className="flex gap-2">
              <label htmlFor={`${id}-email`} className="sr-only">Email</label>
              <input id={`${id}-email`} name="email" type="email" autoComplete="email" placeholder="Enter your email" className="h-12 min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.05] px-5 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#FF8A5C]" />
              <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <button type="submit" disabled={join.status === "sending"} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black disabled:opacity-60">
                {join.status === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden />} Join waitlist
              </button>
            </form>
          )}
          {join.status === "error" && <p role="alert" className="mt-2 text-sm text-danger">{join.message}</p>}
        </div>

        <div className="cr-rise mt-8 w-full max-w-md" style={{ animationDelay: "320ms" }}>
          <div className="flex items-center gap-3 text-xs text-white/40">
            <span className="h-px flex-1 bg-white/10" /> Have an access code? <span className="h-px flex-1 bg-white/10" />
          </div>
          <form onSubmit={onCode} className="mt-4 flex gap-2">
            <label htmlFor={`${id}-code`} className="sr-only">Access code</label>
            <div className="relative min-w-0 flex-1">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden />
              <input id={`${id}-code`} name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Enter access code" className="h-12 w-full rounded-full border border-[#FF5A1F]/40 bg-[#FF5A1F]/[0.08] pl-11 pr-4 font-mono text-sm tracking-wide text-[#12110F] outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-white/40 focus:border-[#FF8A5C]" />
            </div>
            <button type="submit" disabled={code.status === "checking" || code.status === "ok"} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[#FF5A1F] px-5 text-sm font-medium text-[#12110F] disabled:opacity-60">
              {code.status === "checking" || code.status === "ok" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowRight className="size-4" aria-hidden />} Enter Era
            </button>
          </form>
          <div aria-live="polite">{code.status === "error" && <p role="alert" className="mt-2 text-sm text-danger">{code.message}</p>}</div>
        </div>

        <div className="pointer-events-none relative mt-10 flex justify-center" style={{ animation: "cr-fade 1.6s ease 300ms both" }}>
          <ParticleGlobe size={520} className="max-w-[92vw]" />
        </div>
      </main>
    </div>
  );
}
