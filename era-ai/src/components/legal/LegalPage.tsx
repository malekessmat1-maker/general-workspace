import type { ReactNode } from "react";
import Link from "next/link";
import { Eyebrow } from "@/components/ui/Eyebrow";

/**
 * CLIENT-APPROVAL: set to true once a lawyer has reviewed the legal copy.
 * While false, each legal page shows a visible "draft" notice.
 */
export const LEGAL_REVIEWED = true;

export const LEGAL_UPDATED = "21 November 2026";

const legalNav = [
  { href: "/terms", label: "Terms of service" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/refunds", label: "Refunds & cancellation" },
  { href: "/legal-notice", label: "Legal notice" },
  { href: "/legal/acceptable-use", label: "Acceptable use" },
  { href: "/legal/api-terms", label: "API & connected apps" },
  { href: "/legal/cookies", label: "Cookies & storage" },
  { href: "/legal/credits", label: "Video credits" },
];

export function LegalPage({ title, intro, children, current }: { title: string; intro: string; children: ReactNode; current: string }) {
  return (
    <div className="container-era grid gap-12 pb-24 pt-10 md:pt-14 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-3">
        <nav aria-label="Legal" className="lg:sticky lg:top-24">
          <Eyebrow>Legal</Eyebrow>
          <ul className="mt-4 space-y-1">
            {legalNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={l.href === current ? "page" : undefined} className="block py-1.5 text-[0.9375rem] text-muted hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <article className="min-w-0 max-w-[44rem] lg:col-span-8 lg:col-start-5">
        <h1 className="t-h1">{title}</h1>
        <p className="t-lead mt-6">{intro}</p>
        <p className="mt-4 font-mono text-xs text-muted">Last updated: {LEGAL_UPDATED}</p>
        {!LEGAL_REVIEWED && (
          <p role="note" className="frame mt-8 bg-surface px-4 py-3 text-sm text-ink-2">
            This document is a plain-language draft and is pending legal review before it takes effect.
          </p>
        )}
        <div className="mt-10 space-y-8 leading-relaxed text-ink-2 [&_h2]:mb-3 [&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_h3]:mb-2 [&_h3]:mt-8 [&_h3]:font-medium [&_h3]:text-ink [&_li]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:text-ink">
          {children}
        </div>
      </article>
    </div>
  );
}

/** Simple bordered table for legal pages. */
export function LegalTable({ head, rows }: { head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead className="bg-surface text-ink">
          <tr>{head.map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="px-4 py-2.5">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
