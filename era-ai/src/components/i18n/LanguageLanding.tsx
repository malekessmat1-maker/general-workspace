import type { Metadata } from "next";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { type Lang, type LandingCopy, landing, langInfo, languageAlternates } from "@/content/i18n";
import { LandingHero } from "./LandingHero";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function landingMetadata(lang: Exclude<Lang, "en">): Metadata {
  const c = landing[lang];
  const path = langInfo[lang].path;
  return {
    title: { absolute: c.title },
    description: c.description,
    alternates: { canonical: path, languages: languageAlternates() },
    openGraph: { title: c.title, description: c.description, url: path, locale: langInfo[lang].hreflang.replace("-", "_") },
  };
}

/**
 * One landing page per language: the before/after, four honest points, the privacy promise and a language switcher.
 * The root layout's <html> stays lang="en" (it's shared by every page); this page's content carries its own lang and
 * dir, which is what screen readers, fonts and the RTL rules in globals.css follow.
 */
export function LanguageLanding({ lang }: { lang: Exclude<Lang, "en"> }) {
  const c: LandingCopy = landing[lang];
  const info = langInfo[lang];
  return (
    <div lang={info.hreflang} dir={info.dir}>
      <section aria-labelledby="landing-title" className="stage-dark relative -mt-[68px] overflow-hidden bg-[#08080a] pb-14 pt-[104px] text-ink md:pb-20 md:pt-[128px]">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_30%,rgba(255,90,31,0.22),transparent_70%)]" />
        <div className="container-era relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="t-label text-muted">{c.eyebrow}</p>
            <h1 id="landing-title" className="mt-4 font-display text-[clamp(2.4rem,5.2vw,4.75rem)] font-bold leading-[1.02] tracking-[-0.035em]">
              {c.h1[0]}
              <span className="text-accent">{c.h1[1]}</span>
              {c.h1[2]}
            </h1>
            <p className="t-lead mt-5 max-w-xl text-ink-2">{c.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/create" size="lg" arrow>
                {c.ctaPrimary}
              </ButtonLink>
              <ButtonLink href="/pricing" size="lg" variant="outline">
                {c.ctaSecondary}
              </ButtonLink>
            </div>
            <p className="mt-6 text-sm text-muted">{c.uiNote}</p>
          </div>
          <div className="lg:col-span-7">
            <LandingHero copy={c} />
          </div>
        </div>
      </section>

      <section aria-labelledby="landing-points" className="section-y border-t border-line">
        <div className="container-era">
          <h2 id="landing-points" className="t-h2 max-w-3xl">
            {c.pointsTitle}
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-2">
            {c.points.map((p) => (
              <li key={p.t} className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
                <p className="flex items-center gap-2.5 font-display text-xl font-semibold">
                  <Check className="size-5 shrink-0 text-accent-ink" aria-hidden />
                  {p.t}
                </p>
                <p className="mt-2 text-ink-2">{p.d}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8">
            <Link href="/#samples" hrefLang="en" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              {c.samplesLink}
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="landing-trust" className="border-t border-line bg-surface">
        <div className="container-era flex flex-col gap-5 py-10 md:flex-row md:items-center md:gap-8">
          <ShieldCheck className="size-8 shrink-0 text-accent-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 id="landing-trust" className="font-display text-2xl font-semibold">
              {c.trustTitle}
            </h2>
            <p className="mt-2 text-ink-2">{c.trustBody}</p>
          </div>
          <Link href="/privacy" hrefLang="en" className="inline-flex h-11 shrink-0 items-center rounded-full border border-line-strong px-5 font-medium hover:border-ink">
            {c.trustLink}
          </Link>
        </div>
      </section>

      <div className="border-t border-line">
        <div className="container-era flex flex-wrap items-center justify-between gap-3 py-6">
          <p className="text-sm text-muted">{c.switcher}</p>
          <LanguageSwitcher current={lang} label={c.switcher} />
        </div>
      </div>
    </div>
  );
}
