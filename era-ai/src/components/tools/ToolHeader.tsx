import Link from "next/link";
import type { ReactNode } from "react";

/** The top of a tool page (AI Video, Voice, Edit): what it does in one line, and the way back to the all-in-one Studio. */
export function ToolHeader({ label, title, lead, children }: { label: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-[24rem] bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent)]" />
      <div className="container-era relative flex flex-col items-center pb-12 pt-12 md:pb-16 md:pt-16">
        <p className="t-label text-accent-ink">{label}</p>
        <h1 className="t-h1 mt-4 max-w-3xl text-center">{title}</h1>
        <p className="t-lead mt-4 max-w-xl text-center">{lead}</p>
        <p className="mt-3 text-center text-sm text-muted">
          Want it all from one prompt?{" "}
          <Link href="/chat" className="font-medium text-ink underline underline-offset-4">
            Open Studio
          </Link>
        </p>
        {children && <div className="mt-8 w-full max-w-3xl">{children}</div>}
      </div>
    </section>
  );
}

/** A plain note for a tool the customer can't use yet: why, and where to go. */
export function ToolNote({ children, href = "/pricing", cta = "See plans" }: { children: ReactNode; href?: string; cta?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-raised p-5 text-sm text-ink-2">
      <p>{children}</p>
      <Link href={href} className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-4 font-medium text-bg">
        {cta}
      </Link>
    </div>
  );
}
