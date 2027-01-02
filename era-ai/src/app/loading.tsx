/**
 * Instant page change. Every tool page (Studio, AI Video, Voice, Editor, Clips…) reads the session and plan on the
 * server before it can draw, and its layout reads cookies for the auth provider. Without a loading boundary above
 * those layouts, a click on the top nav did nothing until all of that finished. This fallback sits under the root
 * layout, so it wraps every segment's layout too: Next prefetches it with the link and shows it the moment the link
 * is clicked, then swaps in the real page as it streams. Shaped like ToolHeader so the page doesn't jump.
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <section className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 h-[24rem] bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent)]"
        />
        <div aria-hidden className="container-era relative flex flex-col items-center pb-12 pt-12 motion-safe:animate-pulse md:pb-16 md:pt-16">
          <div className="h-3 w-16 rounded-full bg-raised" />
          <div className="mt-5 h-10 w-full max-w-xl rounded-xl bg-raised md:h-12" />
          <div className="mt-4 h-4 w-full max-w-md rounded-full bg-raised" />
          <div className="mt-2 h-4 w-full max-w-sm rounded-full bg-raised" />
        </div>
      </section>
      <div aria-hidden className="container-era grid max-w-3xl gap-6 py-12 motion-safe:animate-pulse">
        <div className="h-5 w-40 rounded-full bg-raised" />
        <div className="h-40 rounded-[18px] border border-line bg-raised" />
      </div>
    </div>
  );
}
