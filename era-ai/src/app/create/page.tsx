import type { Metadata } from "next";
import Link from "next/link";
import { Composer } from "@/components/create/Composer";
import { LookPill } from "@/components/looks/LookPill";
import { LookScene } from "@/components/looks/LookScene";
import { getLook, looks } from "@/content/looks";
import { OUTPUT_IDS, MODEL_NAME, type Output } from "@/lib/credits";
import { claudeHealth } from "@/lib/claude/server";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits } from "@/lib/claude/credits";

const LITE = displayCredits(CREDIT_TENTHS.export);
const HIGH = displayCredits(CREDIT_TENTHS.opusExport);

export const metadata: Metadata = {
  title: "Create — generate or edit a video",
  description: "Describe a video and Era generates it in the look you choose, or upload footage and tell us how to edit it.",
  alternates: { canonical: "/create" },
};

export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { mode, output, look } = await searchParams;
  const initialLook = getLook(typeof look === "string" ? look : null)?.id ?? null;
  const initialOutput: Output = (OUTPUT_IDS as readonly string[]).includes(output as string) ? (output as Output) : mode === "edit" ? "director" : "motion";
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-[28rem] bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent)]" />
        <div className="container-era relative flex flex-col items-center pb-16 pt-14 md:pt-20">
          <p className="t-label text-accent-ink">03 — Create</p>
          <h1 className="t-h1 mt-5 max-w-3xl text-center">What are we making?</h1>
          <p className="t-lead mt-5 max-w-xl text-center">
            {MODEL_NAME} makes motion graphics from a prompt, directs the edit of your footage, cuts it for retention, animates a single graphic, or simply cuts your video. Pick a look, or let it choose.
          </p>
          <div className="mt-10 w-full max-w-3xl">
            <Composer initialOutput={initialOutput} initialLook={initialLook} studio={claudeHealth().mode !== "off"} />
          </div>
        </div>
      </section>

      <section aria-labelledby="pricing-note" className="container-era grid gap-6 py-12 md:grid-cols-3">
        <h2 id="pricing-note" className="sr-only">How credits work</h2>
        <Note title="Website samples included" body={`${LITE} credits on Lite or Medium for any website sample style — captions, pop-ups, motion graphics, retention edits, and transitions.`} />
        <Note title="Lite, Medium & High (Pro)" body={`Choose Lite or Medium for ${LITE} credits, or High (VIVI Pro) for complex multi-layered tasks at ${HIGH} credits. The first ${FREE_REVISIONS_PER_EXPORT} changes to each video are free, then ${displayCredits(CREDIT_TENTHS.revision)} credits a change.`} />
        <Note title="Plans" body="There’s no free tier: choose a plan to get credits." link={{ href: "/pricing", label: "See pricing" }} />
      </section>

      <section aria-labelledby="looks-strip" className="bg-stage-raised py-14 text-white">
        <div className="container-era">
          <div className="flex items-end justify-between gap-4">
            <h2 id="looks-strip" className="t-h3">Need inspiration? Start from a look.</h2>
            <Link href="/#looks" className="text-sm text-stage-muted underline underline-offset-4 hover:text-white">All looks</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {looks.slice(0, 8).map((l) => (
              <li key={l.id}>
                <LookScene id={l.id} className="rounded-[var(--radius-md)] ring-1 ring-white/10" />
                <LookPill look={l} className="mt-3" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

function Note({ title, body, link }: { title: string; body: string; link?: { href: string; label: string } }) {
  return (
    <div className="border-t border-line-strong pt-5">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
      {link && <Link href={link.href} className="mt-2 inline-block text-sm font-medium underline underline-offset-4">{link.label}</Link>}
    </div>
  );
}
