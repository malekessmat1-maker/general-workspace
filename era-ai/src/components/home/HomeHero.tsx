import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";
import { EditPlan } from "./EditPlan";

/** Promise, one action, and one playable result straight away. */
export function HomeHero() {
  return (
    <section aria-labelledby="hero-title" className="stage-dark relative isolate overflow-hidden bg-[#0b0b0c] text-ink">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[34rem] w-[min(70rem,140vw)] -translate-x-1/2 bg-[radial-gradient(50%_60%_at_50%_0%,rgba(255,90,31,0.28),transparent_70%)]" />
      <div className="container-era pb-14 pt-12 md:pb-20 md:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-medium text-accent">Videos from an idea · edits of your footage · animated graphics</p>
          <h1 id="hero-title" className="mt-4 text-balance font-display text-[clamp(2.5rem,7.2vw,5.25rem)] font-semibold leading-[1.02] tracking-[-0.04em]">
            Your idea in. <span className="block">A finished <span className="whitespace-nowrap">video out.</span></span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/85">
            Describe a video, send footage to be edited, or animate a graphic. You see the cost before you send, and the finished file arrives in My projects.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/create" size="lg" arrow>
              Create your first video
            </ButtonLink>
            <Link href="/style-lab" className="inline-flex min-h-11 items-center px-3 text-[0.9375rem] font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-accent">
              or set your style first
            </Link>
          </div>
          <p className="mt-4 text-sm text-white/75">{FREE_SIGNUP_CREDITS} free credits for new accounts · no card needed</p>
        </div>
        <div className="mt-12 md:mt-16">
          <EditPlan embedded />
          <p className="mt-4 text-center text-sm text-white/75">
            Illustrative edit made by hand by the Era team from licensed stock footage — not an automatic output.{" "}
            <Link href="/legal/credits" className="underline underline-offset-2 hover:text-white">Footage credits</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
