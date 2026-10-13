import Link from "next/link";

/** Plain statement of what the examples on this site are — and aren't. */
export function AboutExamples() {
  return (
    <section aria-labelledby="about-examples-title" className="border-t border-line">
      <div className="container-era py-12 md:py-16">
        <div className="max-w-3xl rounded-[var(--radius-md)] border border-line bg-surface p-6">
          <h2 id="about-examples-title" className="font-display text-xl font-semibold tracking-[-0.02em]">About the examples on this site</h2>
          <p className="mt-3 leading-relaxed text-ink-2">
            The clips on these pages are illustrative edits made by hand by the Era team, from licensed stock footage, to show each style. They aren’t
            customer projects or automatic outputs, and we don’t show reviews or results we can’t back up. When real customer work is shared, it will
            say what was sent in, what came back and what it cost. <Link href="/legal/credits" className="text-ink underline underline-offset-2">Footage credits</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
