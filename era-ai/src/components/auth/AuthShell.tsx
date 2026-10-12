import { Suspense, type ReactNode } from "react";
import { mediaClips } from "@/content/stock";

/** Split layout for auth pages: form on the left, the brand film still on the right. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="container-era grid min-h-[calc(100dvh-68px)] gap-12 py-10 lg:grid-cols-2 lg:items-center lg:gap-20">
      <div className="mx-auto w-full max-w-md">
        <Suspense>{children}</Suspense>
      </div>
      <div className="relative hidden overflow-hidden rounded-[var(--radius-lg)] bg-charcoal lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element -- static poster from /public, already compressed */}
        <img src="/media/hero-poster.webp" alt="" className="aspect-[4/5] w-full object-cover object-[65%_50%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,rgba(23,27,24,0.85)_0%,transparent_55%)]" />
        <div className="absolute inset-x-8 bottom-8 text-ivory">
          <p className="font-serif text-4xl leading-tight">
            Your vision. <em className="italic text-champagne">Beautifully in motion.</em>
          </p>
          <p className="mt-3 text-xs text-ivory/60">Still: {mediaClips.hero.alt.toLowerCase()} — licensed stock footage.</p>
        </div>
      </div>
    </div>
  );
}
