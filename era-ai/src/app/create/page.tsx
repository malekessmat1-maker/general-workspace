import type { Metadata } from "next";
import Link from "next/link";
import { Composer } from "@/components/create/Composer";
import { LookPill } from "@/components/looks/LookPill";
import { LookScene } from "@/components/looks/LookScene";
import { getLook, looks } from "@/content/looks";
import { FREE_SIGNUP_CREDITS, OUTPUT_IDS, GENERATE_CREDITS_PER_SECOND } from "@/lib/credits";
import { intentFromParams } from "@/lib/intents";
import { editRatePerMinute, freeAllowanceExamples, getExample } from "@/lib/pricing-guide";
import { creditRates } from "@/content/pricing";
import { videoProviderEnabled } from "@/lib/video/config";

export const metadata: Metadata = {
  title: "Create — generate or edit a video",
  description: "Describe a video and Era generates it in the look you choose, or upload footage and tell us how to edit it.",
  alternates: { canonical: "/create" },
};

export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { mode, output, look, intent } = await searchParams;
  const initialLook = getLook(typeof look === "string" ? look : null)?.id ?? null;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  // ?intent=idea|edit|graphic, plus the older ?output= and ?mode= links.
  const { output: initialOutput } = intentFromParams({ intent: str(intent), output: str(output), mode: str(mode) }, OUTPUT_IDS);
  const studio = videoProviderEnabled();
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-[28rem] bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent)]" />
        <div className="container-era relative flex flex-col items-center pb-16 pt-14 md:pt-20">
          <h1 className="t-h1 max-w-3xl text-center">What are we making?</h1>
          <p className="t-lead mt-5 max-w-xl text-center">
            Start from an idea, your own footage, or a single graphic. You’ll see the cost before you send anything.
          </p>
          <div className="mt-10 w-full max-w-3xl">
            <Composer initialOutput={initialOutput} initialLook={initialLook} studio={studio} />
          </div>
        </div>
      </section>

      <section aria-labelledby="pricing-note" className="container-era grid gap-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <h2 id="pricing-note" className="sr-only">How credits and production work</h2>
        <Note
          title="From an idea, or a graphic"
          body={`Charged on the finished length: ${GENERATE_CREDITS_PER_SECOND} credits a second, so a 15-second video is ${getExample("idea-15").credits} credits and a 10-second graphic ${getExample("graphic-10").credits}.`}
        />
        <Note
          title="Editing your footage"
          body={`Charged on the length of the footage you upload: ${creditRates.captions} credits a minute to cut and caption, ${editRatePerMinute("director", "type1")} with pop-ups, ${editRatePerMinute("retention")} for a retention edit.`}
        />
        <Note
          title="Who makes it"
          body={
            studio
              ? "Videos from an idea or a graphic are generated automatically. Edits of your footage are produced by the Era team. Everything is delivered to My projects."
              : "Every project is produced by the Era team using VIVI, Era’s production tools, and delivered to My projects. You can follow its status there."
          }
        />
        <Note
          title="Free to start"
          body={`New accounts get ${FREE_SIGNUP_CREDITS} credits — enough for ${freeAllowanceExamples()[0]}. If a job costs more than your balance, nothing is charged and it doesn’t start.`}
          link={{ href: "/pricing", label: "See pricing" }}
        />
      </section>

      <section aria-labelledby="looks-strip" className="bg-[#161618] py-14 text-white">
        <div className="container-era">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="looks-strip" className="t-h3">Want a starting point? Pick a look.</h2>
              <p className="mt-2 text-sm text-white/75">Choosing one sets it in the composer above. The clips are illustrative edits made by hand from stock footage.</p>
            </div>
            <Link href="/looks" className="inline-flex min-h-10 items-center text-sm text-white/85 underline underline-offset-4 hover:text-white">All {looks.length} looks</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {looks.slice(0, 4).map((l) => (
              <li key={l.id}>
                <Link href={`/create?look=${l.id}`} className="group block rounded-[var(--radius-md)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus)]" aria-label={`Use the ${l.name} look`}>
                  <LookScene id={l.id} still className="rounded-[var(--radius-md)] ring-1 ring-white/10 transition group-hover:ring-white/40" />
                  <LookPill look={l} className="mt-3" />
                </Link>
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
