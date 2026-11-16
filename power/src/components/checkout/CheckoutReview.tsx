"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CreditCard, Loader2, Lock, ShieldCheck, Smartphone, X } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { formatPrice } from "@/lib/catalog";

export interface ReviewLine {
  name: string;
  detail?: string;
  qty?: number;
  amount: number;
}

const AFTER = [
  { t: "Pay securely", s: "Apple Pay or card, in US dollars, right here on POWER." },
  { t: "Get your portal code", s: "Your private BOOSTER portal opens the moment payment clears." },
  { t: "Take the style test", s: "Pick your editing level, captions, motion graphics and sound." },
  { t: "Upload & we get to work", s: "Send footage or a Drive link. Follow every step live." },
];

/**
 * POWER's own checkout page: what you're buying, the total, what happens next, then one button to Kashier.
 * `start` posts to the checkout API and returns the Kashier URL (or an error).
 */
export function CheckoutReview({
  eyebrow,
  title,
  subtitle,
  lines,
  total,
  includes,
  note,
  backHref,
  backLabel,
  endpoint,
  payload,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  lines: ReviewLine[];
  total: number;
  includes: string[];
  note?: string;
  backHref: string;
  backLabel: string;
  endpoint: string;
  payload: unknown;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frame, setFrame] = useState<{ embedUrl: string; redirectUrl: string } | null>(null);

  // Kashier's form talks to this page: after paying it asks us to go to POWER's return address.
  useEffect(() => {
    if (!frame) return;
    const onMessage = (e: MessageEvent) => {
      if (!/^https:\/\/([a-z0-9-]+\.)?kashier\.io$/.test(e.origin)) return;
      const m = e.data as { message?: string; params?: { redirectUrl?: string } };
      if (m?.message === "urlRedirection" && m.params?.redirectUrl) {
        const to = m.params.redirectUrl.replace(/&amp;/g, "&");
        if (to.startsWith(window.location.origin + "/")) window.location.replace(to);
      } else if (m?.message === "closeIframe") {
        setFrame(null);
      }
    };
    window.addEventListener("message", onMessage);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("message", onMessage);
      document.body.style.overflow = prev;
    };
  }, [frame]);

  const [apple, setApple] = useState(false);
  useEffect(() => {
    // Apple Pay is offered on Apple devices (iPhone, iPad, Mac).
    setApple(/iPhone|iPad|Macintosh|Mac OS X/.test(navigator.userAgent));
  }, []);

  const pay = async (via: "card" | "apple" = "card") => {
    setBusy(true);
    setError(null);
    const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null);
    const data = await r?.json().catch(() => null);
    if (!r?.ok || !data?.redirectUrl) {
      setBusy(false);
      return setError(data?.error ?? "We couldn't open the payment page. Please try again.");
    }
    if (data.embedUrl && via === "card") {
      setBusy(false);
      return setFrame({ embedUrl: data.embedUrl, redirectUrl: data.redirectUrl });
    }
    window.location.assign(data.redirectUrl);
  };

  const totalText = formatPrice(total);

  return (
    <main className="min-h-dvh bg-paper px-4 pb-36 pt-6 text-ink sm:px-6 lg:px-10 lg:pb-16">
      <div className="mx-auto max-w-[1180px]">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="POWER home">
            <LogoMark className="h-8 w-8" /> POWER
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-char hairline">
            <Lock className="h-3.5 w-3.5 text-crimson" /> Secure checkout
          </span>
        </header>

        <Link href={backHref} className="mt-10 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-stone hover:text-ink">
          <ArrowLeft size={15} /> {backLabel}
        </Link>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          {/* Order */}
          <section aria-labelledby="order-title" className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white sm:p-10">
            <div aria-hidden className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-crimson/40 blur-[100px]" />
            <div className="relative">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">{eyebrow}</p>
              <h1 id="order-title" className="display mt-3 text-[clamp(2.1rem,5vw,3.6rem)]">
                {title}
              </h1>
              {subtitle && <p className="mt-2 text-[15px] text-white/65">{subtitle}</p>}

              <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
                {lines.map((l) => (
                  <li key={l.name} className="flex items-start justify-between gap-4 py-4">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium">
                        {l.qty && l.qty > 1 ? `${l.qty} × ` : ""}
                        {l.name}
                      </span>
                      {l.detail && <span className="mt-0.5 block text-[13px] text-white/55">{l.detail}</span>}
                    </span>
                    <span className="whitespace-nowrap font-mono text-[14px] text-white/85">{formatPrice(l.amount)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex items-end justify-between gap-4">
                <span className="text-[13px] text-white/60">Total today</span>
                <span className="text-right">
                  <span className="block text-[clamp(2.2rem,5vw,3.2rem)] font-medium leading-none tracking-[-0.05em]">{formatPrice(total)}</span>
                  <span className="mt-1 block text-[12px] text-white/55">US dollars · one payment</span>
                </span>
              </div>
              {note && <p className="mt-4 rounded-2xl bg-white/[0.07] px-4 py-3 text-[13px] text-white/75">{note}</p>}

              {includes.length > 0 && (
                <div className="mt-8">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-white/50">What you get</p>
                  <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {includes.map((inc) => (
                      <li key={inc} className="flex gap-2.5 text-[13.5px] leading-snug text-white/85">
                        <Check size={15} className="mt-0.5 shrink-0 text-crimson" />
                        {inc}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Pay */}
          <section aria-label="Payment" className="flex flex-col gap-5">
            <div className="rounded-[32px] bg-white p-6 hairline sm:p-8">
              <p className="eyebrow">After you pay</p>
              <ol className="mt-5 space-y-4">
                {AFTER.map((a, i) => (
                  <li key={a.t} className="flex gap-3.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink font-mono text-[11px] text-white">{i + 1}</span>
                    <span>
                      <span className="block text-[14.5px] font-semibold">{a.t}</span>
                      <span className="block text-[13px] leading-snug text-stone">{a.s}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="hidden rounded-[32px] bg-white p-6 hairline sm:p-8 lg:block">
              <PayBlock busy={busy} error={error} pay={pay} totalText={totalText} apple={apple} />
            </div>
          </section>
        </div>
      </div>

      {frame && <PaymentSheet frame={frame} totalText={totalText} title={title} onClose={() => setFrame(null)} />}

      {/* Phones: the pay button stays in reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <PayBlock busy={busy} error={error} pay={pay} totalText={totalText} apple={apple} compact />
      </div>
    </main>
  );
}

function PayBlock({ busy, error, pay, totalText, compact, apple }: { busy: boolean; error: string | null; pay: (via?: "card" | "apple") => void; totalText: string; compact?: boolean; apple?: boolean }) {
  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-crimson/8 px-4 py-2.5 text-[13px] text-crimson">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => pay("card")}
        disabled={busy}
        data-track="checkout:pay"
        className={`group flex w-full items-center justify-between rounded-full bg-crimson pl-6 pr-2 font-medium text-white shadow-[0_18px_40px_-16px_rgba(227,23,55,0.75)] transition hover:brightness-110 disabled:opacity-60 ${compact ? "h-14 text-[15px]" : "h-16 text-[16px]"}`}
      >
        <span className="inline-flex items-center gap-2">
          <Lock className="h-4 w-4" /> Pay {totalText} securely
        </span>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-crimson transition group-hover:translate-x-0.5">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
        </span>
      </button>
      {apple && (
        <button
          type="button"
          onClick={() => pay("apple")}
          disabled={busy}
          data-track="checkout:applepay"
          aria-label={`Pay ${totalText} with Apple Pay`}
          className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-black font-medium text-white transition hover:bg-[#1c1c1e] disabled:opacity-60 ${compact ? "h-12 text-[15px]" : "h-14 text-[16px]"}`}
        >
          Pay with
          <svg viewBox="0 0 24 24" className="h-[1.15em] w-[1.15em] -translate-y-[1px]" fill="currentColor" aria-hidden="true">
            <path d="M16.37 12.62c-.02-2.1 1.72-3.12 1.8-3.17-.98-1.43-2.5-1.63-3.04-1.65-1.29-.13-2.53.76-3.18.76-.66 0-1.67-.74-2.75-.72-1.41.02-2.72.82-3.44 2.09-1.47 2.55-.38 6.32 1.05 8.39.7 1.01 1.53 2.15 2.62 2.11 1.05-.04 1.45-.68 2.72-.68 1.27 0 1.63.68 2.74.66 1.13-.02 1.85-1.03 2.54-2.05.8-1.17 1.13-2.31 1.15-2.37-.03-.01-2.2-.84-2.21-3.37zM14.29 6.44c.58-.7.97-1.68.86-2.65-.83.03-1.84.55-2.44 1.25-.53.62-1 1.61-.88 2.56.93.07 1.87-.47 2.46-1.16z" />
          </svg>
          Pay
        </button>
      )}
      <p className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-stone ${compact ? "mt-2 text-[11px]" : "mt-4 text-[12.5px]"}`}>
        <span className="inline-flex items-center gap-1">
          <CreditCard className="h-3.5 w-3.5" /> Apple Pay, Visa, Mastercard &amp; Meeza
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5" /> Processed by Kashier — POWER never sees your card
        </span>
      </p>
      {(
        <p className={`text-center leading-relaxed text-stone ${compact ? "mt-1 text-[11px]" : "mt-4 text-[12px]"}`}>
          By paying you agree to our{" "}
          <Link href="/refund-policy" className="font-medium text-ink underline underline-offset-2">
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>
      )}
    </div>
  );
}

/** Kashier's secure card form inside a POWER window — the customer never leaves powerstudios.online. */
function PaymentSheet({ frame, totalText, title, onClose }: { frame: { embedUrl: string; redirectUrl: string }; totalText: string; title: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div role="dialog" aria-modal="true" aria-label="Secure payment" className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/75 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="flex h-[94dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] sm:h-[min(720px,92dvh)] sm:rounded-[28px]">
        <div className="relative overflow-hidden bg-ink px-5 pb-5 pt-4 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-crimson/45 blur-[70px]" />
          <div className="relative flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
              <LogoMark className="h-6 w-6" color="#fff" /> POWER
            </span>
            <button type="button" onClick={onClose} aria-label="Close payment" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="relative mt-4 flex items-end justify-between gap-3">
            <span className="min-w-0">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">Paying for</span>
              <span className="block truncate text-[16px] font-medium">{title}</span>
            </span>
            <span className="whitespace-nowrap text-[22px] font-semibold tracking-[-0.03em]">{totalText}</span>
          </div>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {!loaded && (
            <div className="absolute inset-0 grid place-items-center">
              <Loader2 className="h-7 w-7 animate-spin text-crimson" />
            </div>
          )}
          {/* Kashier's own header (business name, close) sits above the form: it's covered by POWER's header instead. */}
          <iframe
            src={frame.embedUrl}
            title="Kashier secure payment"
            allow="payment"
            onLoad={() => setLoaded(true)}
            className={`absolute inset-x-0 -top-[104px] h-[calc(100%+104px)] w-full border-0 transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[11.5px] text-stone">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-crimson" /> Encrypted · POWER never sees your card
          </span>
          <span className="shrink-0 font-medium text-ink">Apple Pay · Visa · Mastercard</span>
        </div>
      </div>
    </div>
  );
}
