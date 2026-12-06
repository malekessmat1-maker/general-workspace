"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CinematicStyles } from "@/components/home/CinematicStyles";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { STYLE_FAMILIES, type StyleFamily, styleLabel } from "@/lib/epoch/editing";
import { catalogue, type StyleSample, styleSamples } from "@/content/styleSamples";

const familyName = (f: StyleFamily) => STYLE_FAMILIES.find((x) => x.id === f)?.label ?? f;
/** Library ids (`lower_third_glass`, `popup_chat_bubble`) as words. */
const words = (s: string) => s.replace(/^(look_|popup_)/, "").replace(/_/g, " ");
const FAMILY_LINE: Record<StyleFamily, string> = {
  captions: "Word-by-word captions: the look, font, size, colours and where they sit.",
  popups: "Captions plus graphics that pop on key words — numbers, emoji, chat bubbles, labels.",
  motion: "A brand palette with motion templates: lower thirds, counters, headlines and calls to action.",
  full_motion: "Every frame designed: titles, counters and kinetic type, cut at a set pace with a grade.",
  hybrid: "Your footage with motion layered in: intros, name tags, stats and pop-ups, paced and graded.",
};

function chipsFor(s: StyleSample): string[] {
  return [
    `${words(s.preset)} captions`,
    `${s.font}`,
    ...s.templates.map(words),
    ...s.popups.map(words),
    ...(s.grade && s.grade !== "punchy_social" ? [`${words(s.grade)} grade`] : []),
    ...(s.pace ? [`${s.pace}s shots`] : []),
  ];
}

/** DRAFT page (see app/styles/page.tsx). Real frames, real library data; no counts beyond the catalogue's own. */
export function StyleLibraryDraft() {
  const [family, setFamily] = useState<StyleFamily | "all">("all");
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return styleSamples.filter((s) => {
      if (family !== "all" && s.family !== family) return false;
      const hay = `${s.id} ${s.name} ${chipsFor(s).join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [family, q]);

  return (
    <>
      <div role="note" className="border-b border-warning/40 bg-warning/10">
        <p className="container-era py-2.5 text-sm text-ink">
          <strong>Draft for the owner’s review.</strong> This page isn’t linked anywhere and isn’t indexed by search engines.
        </p>
      </div>

      <section aria-labelledby="styles-title" className="section-y">
        <div className="container-era">
          <p className="t-label text-muted">Style library</p>
          <h1 id="styles-title" className="t-h1 mt-4 max-w-[16ch]">
            {catalogue.total.toLocaleString("en-US")} edit styles. <span className="font-serif font-normal italic tracking-[-0.03em] text-accent-ink [font-variation-settings:normal]">Pick one.</span>
          </h1>
          <p className="t-lead mt-6 max-w-2xl text-ink-2">
            Three cinematic levels, then five families with a thousand styles in each. Every style is a complete recipe Era’s editor follows — captions, colours, graphics and pacing. Choose one in the chat, or let Era pick for you.
          </p>
          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line sm:grid-cols-5">
            {STYLE_FAMILIES.map((f) => (
              <div key={f.id} className="bg-bg p-4">
                <dt className="text-sm text-muted">{f.label}</dt>
                <dd className="mt-1 font-display text-3xl font-bold tracking-[-0.03em]">{catalogue.perFamily.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <CinematicStyles />

      <section aria-labelledby="styles-grid-title" className="border-t border-line bg-surface py-16 md:py-24">
        <div className="container-era">
          <h2 id="styles-grid-title" className="t-h2">25 styles, one clip</h2>
          <p className="mt-3 max-w-2xl text-ink-2">Five styles from each family, rendered by Era’s editor on the same test clip. Two frames each, about 1.3 and 4.2 seconds in.</p>

          <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div role="group" aria-label="Family" className="flex flex-wrap gap-2">
              {(["all", ...STYLE_FAMILIES.map((f) => f.id)] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={family === f}
                  onClick={() => setFamily(f)}
                  className={cn("h-11 rounded-full border px-4 text-sm font-medium transition-colors", family === f ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink")}
                >
                  {f === "all" ? "All" : familyName(f)}
                </button>
              ))}
            </div>
            <label className="relative block lg:w-80">
              <span className="sr-only">Search styles</span>
              <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search: serif, karaoke, lower third…"
                className="h-11 w-full rounded-full border border-line-strong bg-bg ps-10 pe-4 text-[0.9375rem] outline-none focus:border-[var(--focus)]"
              />
            </label>
          </div>
          {family !== "all" && <p className="mt-4 text-sm text-muted">{FAMILY_LINE[family]}</p>}
          <p className="mt-4 text-sm text-muted" aria-live="polite">
            {shown.length} of {styleSamples.length} sample styles
          </p>

          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-line bg-raised p-2.5">
                <div aria-hidden className="relative flex aspect-[16/10] items-end justify-center overflow-hidden rounded-[var(--radius-sm)] bg-screen p-4" style={{ background: "linear-gradient(160deg, #1c1c22, #050505)" }}>
                  <p className="text-center font-bold leading-tight" style={{ fontFamily: s.font, fontSize: "1.05rem", color: "#fff" }}>
                    Small changes add up to <span style={{ color: s.colors[s.colors.length - 1] ?? "#ff5a1f" }}>something big</span>
                  </p>
                </div>
                <div className="px-1.5 pb-1.5">
                  <p className="t-label text-accent-ink">{familyName(s.family)}</p>
                  <h3 className="mt-1.5 font-display text-base font-semibold leading-snug tracking-[-0.01em]">{styleLabel(s)}</h3>
                  <ul aria-label="What this style uses" className="mt-2.5 flex flex-wrap gap-1">
                    {chipsFor(s).map((c) => (
                      <li key={c} className="rounded-md border border-line bg-bg px-1.5 py-0.5 text-xs text-muted">
                        {c}
                      </li>
                    ))}
                  </ul>
                  <div aria-hidden className="mt-2.5 flex gap-1">
                    {s.colors.map((c, i) => (
                      <span key={`${c}-${i}`} className="size-4 rounded ring-1 ring-line" style={{ background: c }} />
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="mt-6 text-ink-2">No sample style matches. Clear the search or pick another family.</p>}
        </div>
      </section>

      <section aria-labelledby="styles-what-title" className="section-y border-t border-line">
        <div className="container-era grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="styles-what-title" className="t-h2">What’s in a style</h2>
            <p className="mt-4 text-ink-2">
              The library is built from {catalogue.captionPresets} caption looks, {catalogue.fonts} fonts, {catalogue.templates} motion templates, {catalogue.popups} kinds of pop-up and {catalogue.grades} colour grades.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {STYLE_FAMILIES.map((f) => (
              <li key={f.id} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
                <p className="font-display text-lg font-semibold">{f.label}</p>
                <p className="mt-1.5 text-sm text-ink-2">{FAMILY_LINE[f.id]}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="container-era mt-12 flex flex-wrap gap-3">
          <ButtonLink href="/chat" arrow>
            Choose a style in the chat
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
