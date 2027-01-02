"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Lock, Mail, Plus } from "lucide-react";
import { ttTrack } from "@/lib/tiktok";
import { BUSINESS_EMAIL, BUSINESS_SERVICES, businessItemsParam, formatRange as range, priceBusiness } from "@/lib/business";
import { formatPrice } from "@/lib/catalog";
import { SALE, saleActive, salePrice as sp } from "@/lib/sale";

/** Pick services (and a length / type for each), then check out at the starting price — or email POWER for a tailored quote. */
export function BusinessApply() {
  // service id → chosen option id
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", details: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const picks = Object.entries(picked).map(([service, option]) => ({ service, option }));
  const { lines, min, max } = useMemo(() => priceBusiness(picks), [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  // What they pay (sale prices when a sale is on).
  const saleMin = Math.round(lines.reduce((n, l) => n + sp(l.option.min), 0) * 100) / 100;
  const saleMax = Math.round(lines.reduce((n, l) => n + sp(l.option.max), 0) * 100) / 100;

  const toggle = (id: string) =>
    setPicked((p) => {
      const next = { ...p };
      if (next[id]) delete next[id];
      else next[id] = BUSINESS_SERVICES.find((s) => s.id === id)!.options[0].id;
      return next;
    });

  const mailto = () => {
    const subject = `Business request — ${form.company || form.name}`;
    const body = [
      `Hi POWER,`,
      ``,
      `I'd like a quote for:`,
      ...lines.map((l) => `• ${l.service.name} — ${l.option.label} (${range(sp(l.option.min), sp(l.option.max))})`),
      ``,
      `Estimated range: ${range(saleMin, saleMax)}${saleActive() ? ` (${SALE.label} ${SALE.percent}% off)` : ""}`,
      ``,
      form.details ? `About the project:\n${form.details}\n` : "",
      `${form.name}${form.company ? `, ${form.company}` : ""}`,
      form.phone ? `Phone: ${form.phone}` : "",
    ]
      .filter((l) => l !== "")
      .join("\n");
    return `mailto:${BUSINESS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, picks }) }).catch(() => null);
    const data = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(data?.error ?? "We couldn't send your request. Please email us directly.");
    ttTrack("Contact", { content_name: "Business quote request" });
    const link = mailto();
    setSent(link);
    // Hand them straight to their email app with everything filled in.
    window.location.href = link;
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-2xl rounded-[32px] bg-ink p-8 text-center text-white sm:p-12" role="status">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-crimson">
          <Check className="h-7 w-7" />
        </span>
        <h2 className="display mt-6 text-[34px] sm:text-[44px]">Request received.</h2>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] text-white/70">
          Your email app should have opened with your request filled in — hit send. We&apos;ll reply from <span className="font-medium text-white">{BUSINESS_EMAIL}</span> with a quote inside {range(min, max)}, usually within one working day.
        </p>
        <a href={sent} className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-medium text-ink">
          <Mail className="h-4 w-4" /> Open the email again
        </a>
        <p className="mt-4 text-[12.5px] text-white/50">No email app? Write to {BUSINESS_EMAIL} — we already have your request.</p>
      </div>
    );
  }

  const field = "h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[14px] outline-none transition focus:border-ink/40 focus:bg-white";

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {BUSINESS_SERVICES.map((s) => {
          const on = !!picked[s.id];
          const chosen = s.options.find((o) => o.id === picked[s.id]) ?? s.options[0];
          return (
            <div key={s.id} className={`flex flex-col rounded-[28px] p-6 transition-all duration-300 sm:p-7 ${on ? "bg-white ring-2 ring-crimson shadow-[0_30px_60px_-30px_rgba(227,23,55,0.45)]" : "bg-paper hairline"}`}>
              <button
                type="button"
                onClick={() => {
                  if (!on) ttTrack("AddToCart", { value: sp(s.options[0].min), currency: "USD", content_type: "product", contents: [{ content_id: s.id, content_name: s.name, quantity: 1, price: sp(s.options[0].min) }] });
                  toggle(s.id);
                }}
                aria-pressed={on} className="flex items-start justify-between gap-3 text-left">
                <span>
                  <span className="block text-[1.5rem] font-medium tracking-[-0.03em]">{s.name}</span>
                  <span className="mt-1 block text-[13.5px] leading-snug text-stone">{s.tagline}</span>
                </span>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${on ? "bg-crimson text-white" : "bg-white hairline"}`}>{on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
              </button>

              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-stone">
                {on ? "Your range" : "From"}
                {saleActive() && <span className="ml-2 rounded-full bg-crimson px-2 py-0.5 text-[9.5px] text-white">{SALE.label} −{SALE.percent}%</span>}
              </p>
              {saleActive() && (
                <p className="mt-1.5 text-[14px] text-stone line-through">{on ? range(chosen.min, chosen.max) : formatPrice(Math.min(...s.options.map((o) => o.min)))}</p>
              )}
              <p className="mt-1 text-[1.6rem] font-medium leading-none tracking-[-0.04em]">{on ? range(sp(chosen.min), sp(chosen.max)) : formatPrice(sp(Math.min(...s.options.map((o) => o.min))))}</p>

              {s.options.length > 1 && (
                <div className="mt-5">
                  <p className="mb-2 text-[12px] font-medium text-stone">{s.optionsLabel}</p>
                  <div role="radiogroup" aria-label={`${s.name} ${s.optionsLabel ?? "option"}`} className="flex flex-wrap gap-2">
                    {s.options.map((o) => {
                      const sel = on && picked[s.id] === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          onClick={() => setPicked((p) => ({ ...p, [s.id]: o.id }))}
                          className={`rounded-full px-3.5 py-2 text-[12.5px] font-medium transition ${sel ? "bg-ink text-white" : "bg-white text-ink hairline hover:bg-mist"}`}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                  {on && chosen.note && <p className="mt-2 text-[12px] text-stone">{chosen.note}</p>}
                </div>
              )}
              {s.options.length === 1 && s.options[0].note && <p className="mt-4 text-[12.5px] text-stone">{s.options[0].note}</p>}

              <ul className="mt-5 space-y-2 border-t border-line/70 pt-5">
                {s.includes.map((inc) => (
                  <li key={inc} className="flex gap-2.5 text-[13px] leading-snug">
                    <Check size={15} className="mt-0.5 shrink-0 text-crimson" />
                    {inc}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <form id="apply" onSubmit={submit} className="mt-14 grid gap-8 rounded-[32px] bg-white p-6 hairline sm:p-10 lg:grid-cols-[1fr_400px]">
        <div>
          <p className="eyebrow">Checkout or talk to us</p>
          <h2 className="display mt-3 text-[34px] sm:text-[46px]">Ready when you are.</h2>
          <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-stone">
            <span className="font-medium text-ink">Check out now</span> at the starting price — card or Apple Pay, in US dollars — and the POWER team confirms your brief by email within one working day.
            Prefer a tailored quote first? Fill in your details and <span className="font-medium text-ink">email POWER</span>.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <label className="text-[13px] font-medium">
              Your name
              <input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" className={`${field} mt-1.5`} />
            </label>
            <label className="text-[13px] font-medium">
              Business name
              <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} autoComplete="organization" className={`${field} mt-1.5`} />
            </label>
            <label className="text-[13px] font-medium">
              Email
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" className={`${field} mt-1.5`} />
            </label>
            <label className="text-[13px] font-medium">
              Phone <span className="font-normal text-stone">(optional)</span>
              <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" className={`${field} mt-1.5`} />
            </label>
            <label className="text-[13px] font-medium sm:col-span-2">
              About the project <span className="font-normal text-stone">(optional)</span>
              <textarea rows={4} maxLength={5000} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="What you're launching, deadlines, links to your brand…" className="mt-1.5 w-full rounded-2xl border border-line bg-paper p-4 text-[14px] outline-none transition focus:border-ink/40 focus:bg-white" />
            </label>
            {/* Honeypot: hidden from people, bots fill it. */}
            <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" name="website" />
          </div>
        </div>

        <aside className="flex flex-col rounded-[24px] bg-ink p-6 text-white">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/55">Your order</p>
          {lines.length ? (
            <ul className="mt-4 space-y-3">
              {lines.map((l) => (
                <li key={l.service.id} className="flex items-start justify-between gap-3 text-[13px]">
                  <span>
                    <span className="block font-medium">{l.service.name}</span>
                    <span className="text-white/55">{l.option.label}</span>
                  </span>
                  <span className="text-right">
                    {saleActive() && <span className="block whitespace-nowrap font-mono text-[11px] text-white/40 line-through">{formatPrice(l.option.min)}</span>}
                    <span className="block whitespace-nowrap font-mono text-[12.5px] text-white">{formatPrice(sp(l.option.min))}</span>
                    {l.option.max > l.option.min && <span className="block whitespace-nowrap text-[11px] text-white/45">range {range(sp(l.option.min), sp(l.option.max))}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[13.5px] text-white/60">Pick one or more services above.</p>
          )}
          <div className="mt-6 border-t border-white/15 pt-5">
            <p className="text-[12px] text-white/55">Total today · starting price{saleActive() ? ` · ${SALE.label} −${SALE.percent}%` : ""}</p>
            {saleActive() && lines.length > 0 && <p className="mt-1 text-[14px] text-white/40 line-through">{formatPrice(min)}</p>}
            <p className="mt-1 text-[2rem] font-medium leading-tight tracking-[-0.04em]">{lines.length ? formatPrice(saleMin) : "—"}</p>
            <p className="mt-2 text-[12px] leading-snug text-white/50">
              {lines.length && max > min ? `Full range ${range(saleMin, saleMax)}. ` : ""}Any work beyond the starting scope is quoted by email before we do it.
            </p>
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-crimson/20 px-3 py-2 text-[12.5px] text-white">
              {error}
            </p>
          )}
          <Link
            href={lines.length ? `/checkout/business?items=${businessItemsParam(picks)}` : "#"}
            aria-disabled={!lines.length}
            data-track="cta:business:checkout"
            className={`mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson px-6 text-[14.5px] font-medium text-white transition hover:brightness-110 ${lines.length ? "" : "pointer-events-none opacity-40"}`}
          >
            <Lock className="h-4 w-4" /> Checkout{lines.length ? ` · ${formatPrice(saleMin)}` : ""}
          </Link>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-white/55">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
              <path d="M16.37 12.6c-.02-2.23 1.82-3.3 1.9-3.35-1.04-1.52-2.65-1.72-3.22-1.75-1.37-.14-2.68.81-3.37.81-.7 0-1.77-.79-2.91-.77-1.5.02-2.88.87-3.65 2.21-1.56 2.7-.4 6.7 1.12 8.89.74 1.07 1.62 2.27 2.77 2.23 1.11-.05 1.53-.72 2.88-.72 1.34 0 1.72.72 2.9.7 1.2-.02 1.96-1.09 2.69-2.17.85-1.24 1.2-2.450 1.22-2.51-.03-.01-2.33-.9-2.35-3.560zM14.2 6.07c.61-.74 1.020-1.77.91-2.8-.88.04-1.940.59-2.57 1.33-.56.65-1.06 1.7-.93 2.7.98.08 1.98-.5 2.59-1.23z" />
            </svg>
            Apple Pay or card · secured by Kashier
          </p>
          <button disabled={busy || !lines.length} className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/10 px-6 text-[14px] font-medium text-white transition hover:bg-white/15 disabled:opacity-40">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Mail className="h-4 w-4" /> Email POWER</>}
          </button>
          <p className="mt-2 text-center text-[11.5px] text-white/45">For a tailored quote · opens your email to {BUSINESS_EMAIL}</p>
        </aside>
      </form>
    </>
  );
}
