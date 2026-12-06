"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Minus, Plus } from "lucide-react";
import { TRIAL_ITEMS, MAX_TRIAL_QTY, priceTrial } from "@/lib/trial";
import { formatPrice, formatPriceNumber } from "@/lib/catalog";
import { SALE, saleActive, salePrice } from "@/lib/sale";
import { ttTrack } from "@/lib/tiktok";

export function TryPicker() {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selection = Object.entries(qty)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ id, qty: n }));
  const { total, lines } = priceTrial(selection);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const set = (id: string, n: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(MAX_TRIAL_QTY, n)) }));

  const checkout = () => {
    setBusy(true);
    setError(null);
    window.location.assign(`/checkout/try?items=${selection.map((l) => `${l.id}:${l.qty}`).join(",")}`);
  };


  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TRIAL_ITEMS.map((it) => {
          const n = qty[it.id] ?? 0;
          const on = n > 0;
          return (
            <div
              key={it.id}
              className={`relative flex flex-col rounded-[30px] p-7 transition-all duration-300 md:p-9 ${on ? "bg-white ring-2 ring-crimson shadow-[0_30px_60px_-30px_rgba(227,23,55,0.45)]" : "bg-paper hairline"}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-60">Single service</span>
                {on && <span className="rounded-full bg-crimson px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">{n} selected</span>}
              </div>
              <h2 className="mt-6 text-[1.9rem] font-medium tracking-[-0.04em]">{it.name}</h2>
              <p className="mt-1 text-[14px] text-stone">{it.positioning}</p>

              {saleActive() && (
                <p className="mt-7 flex items-center gap-2">
                  <span className="text-[16px] text-stone line-through">{formatPrice(it.price)}</span>
                  <span className="rounded-full bg-crimson px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">
                    {SALE.label} −{SALE.percent}%
                  </span>
                </p>
              )}
              <div className={`flex items-end gap-2 ${saleActive() ? "mt-2" : "mt-8"}`}>
                <span className="text-[clamp(2.8rem,4.6vw,3.8rem)] font-medium leading-none tracking-[-0.05em]">{formatPriceNumber(salePrice(it.price))}</span>
                <span className="mb-1.5 text-[13px] text-stone">USD</span>
              </div>
              <p className="mt-3 inline-flex w-fit rounded-full bg-white px-3 py-1.5 text-[13px] font-medium hairline">{it.unit}</p>

              <ul className="mt-8 space-y-3">
                {it.includes.map((inc) => (
                  <li key={inc} className="flex gap-3 text-[14px] leading-snug">
                    <Check size={16} className="mt-0.5 shrink-0 text-crimson" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-8">
                {on ? (
                  <div className="flex h-14 items-center justify-between rounded-full bg-ink px-2 text-white">
                    <button type="button" onClick={() => set(it.id, n - 1)} aria-label={`One less ${it.name}`} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20">
                      <Minus size={16} />
                    </button>
                    <span className="text-[15px] font-medium" aria-live="polite">
                      {n} · {formatPrice(Math.round(salePrice(it.price) * n * 100) / 100)}
                    </span>
                    <button
                      type="button"
                      onClick={() => set(it.id, n + 1)}
                      disabled={n >= MAX_TRIAL_QTY}
                      aria-label={`One more ${it.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink transition hover:scale-105 disabled:opacity-40"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      set(it.id, 1);
                      ttTrack("AddToCart", { value: salePrice(it.price), currency: "USD", content_type: "product", contents: [{ content_id: it.id, content_name: it.name, quantity: 1, price: salePrice(it.price) }] });
                    }}
                    data-track={`try:add:${it.id}`}
                    className="flex h-14 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2 text-[15px] font-medium text-white transition-colors hover:bg-char"
                  >
                    Add {it.name.toLowerCase()}
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink">
                      <Plus size={18} />
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ol aria-label="What happens after you pay" className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full bg-paper px-5 py-3.5 text-[13.5px] text-char hairline">
        {["Pay securely", "Get your portal code", "Upload your footage", "We get to work"].map((step, i, all) => (
          <li key={step} className="flex items-center gap-3">
            <span className="flex items-center gap-2">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-ink font-mono text-[10px] text-white">{i + 1}</span>
              {step}
            </span>
            {i < all.length - 1 && <ArrowRight size={14} className="text-stone" aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-center text-[13px] leading-relaxed text-stone">
        Payment is processed securely by Kashier. By purchasing you agree to our{" "}
        <Link href="/refund-policy" className="font-medium text-ink underline underline-offset-2">
          Refund &amp; Cancellation Policy
        </Link>
        . Want more videos for less? <Link href="/#pricing" className="font-medium text-ink underline underline-offset-2">See our packages</Link>.
      </p>

      {/* order summary */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 px-4 pb-4 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-6 ${count ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"}`}
        aria-hidden={!count}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-[26px] bg-ink p-3 pl-6 text-white shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)] sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 pt-2 sm:pt-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
              {count} {count === 1 ? "item" : "items"} selected
            </p>
            <p className="text-[22px] font-semibold tracking-[-0.03em]">{formatPrice(total)}</p>
            {error && (
              <p role="alert" className="mt-1 text-[13px] text-crimson-soft">
                {error}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={checkout}
            disabled={busy || !count}
            tabIndex={count ? 0 : -1}
            data-track="try:checkout"
            className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-crimson px-7 text-[15px] font-medium text-white transition hover:bg-[#c8102e] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Continue to payment {!busy && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </>
  );
}
