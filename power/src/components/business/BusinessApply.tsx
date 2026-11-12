"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Check, Loader2, Mail, Plus } from "lucide-react";
import { BUSINESS_EMAIL, BUSINESS_SERVICES, priceBusiness } from "@/lib/business";
import { formatEgp, formatEgpNumber } from "@/lib/catalog";

const range = (min: number, max: number) => `${formatEgpNumber(min)} – ${formatEgpNumber(max)} EGP`;

/** Pick services (and a length / type for each), see the price range, apply. POWER replies by email with a quote. */
export function BusinessApply() {
  // service id → chosen option id
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", details: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const picks = Object.entries(picked).map(([service, option]) => ({ service, option }));
  const { lines, min, max } = useMemo(() => priceBusiness(picks), [picked]); // eslint-disable-line react-hooks/exhaustive-deps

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
      ...lines.map((l) => `• ${l.service.name} — ${l.option.label} (${range(l.option.min, l.option.max)})`),
      ``,
      `Estimated range: ${range(min, max)}`,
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
              <button type="button" onClick={() => toggle(s.id)} aria-pressed={on} className="flex items-start justify-between gap-3 text-left">
                <span>
                  <span className="block text-[1.5rem] font-medium tracking-[-0.03em]">{s.name}</span>
                  <span className="mt-1 block text-[13.5px] leading-snug text-stone">{s.tagline}</span>
                </span>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${on ? "bg-crimson text-white" : "bg-white hairline"}`}>{on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
              </button>

              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-stone">{on ? "Your range" : "From"}</p>
              <p className="mt-1 text-[1.6rem] font-medium leading-none tracking-[-0.04em]">{on ? range(chosen.min, chosen.max) : `${formatEgpNumber(Math.min(...s.options.map((o) => o.min)))} EGP`}</p>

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

      <form id="apply" onSubmit={submit} className="mt-14 grid gap-8 rounded-[32px] bg-white p-6 hairline sm:p-10 lg:grid-cols-[1fr_380px]">
        <div>
          <p className="eyebrow">Apply</p>
          <h2 className="display mt-3 text-[34px] sm:text-[46px]">Tell us about your business.</h2>
          <p className="mt-3 max-w-lg text-[14px] text-stone">We read every request and reply by email with a quote inside your range — no payment now.</p>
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
              Phone / WhatsApp <span className="font-normal text-stone">(optional)</span>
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
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/55">Your request</p>
          {lines.length ? (
            <ul className="mt-4 space-y-3">
              {lines.map((l) => (
                <li key={l.service.id} className="flex items-start justify-between gap-3 text-[13px]">
                  <span>
                    <span className="block font-medium">{l.service.name}</span>
                    <span className="text-white/55">{l.option.label}</span>
                  </span>
                  <span className="whitespace-nowrap font-mono text-[12px] text-white/80">{range(l.option.min, l.option.max)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[13.5px] text-white/60">Pick one or more services above.</p>
          )}
          <div className="mt-6 border-t border-white/15 pt-5">
            <p className="text-[12px] text-white/55">Estimated range</p>
            <p className="mt-1 text-[1.7rem] font-medium leading-tight tracking-[-0.03em]">{lines.length ? `${formatEgp(min)} – ${formatEgpNumber(max)}` : "—"}</p>
            <p className="mt-2 text-[12px] text-white/50">Your exact quote depends on the brief. It stays inside this range.</p>
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-crimson/20 px-3 py-2 text-[12.5px] text-white">
              {error}
            </p>
          )}
          <button disabled={busy || !lines.length} className="mt-6 inline-flex h-13 min-h-12 items-center justify-center gap-2 rounded-full bg-crimson px-6 text-[14.5px] font-medium text-white transition hover:brightness-110 disabled:opacity-40">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Apply &amp; email POWER <ArrowRight className="h-4 w-4" /></>}
          </button>
          <p className="mt-3 text-center text-[11.5px] text-white/45">Opens your email to {BUSINESS_EMAIL}</p>
        </aside>
      </form>
    </>
  );
}
