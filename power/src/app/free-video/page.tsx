import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Gift } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { FreeVideoForm } from "@/components/free-video/FreeVideoForm";

export const metadata: Metadata = {
  title: "Apply for a free video",
  description: "Apply for a free video edited by POWER Studios. Tell us about your channel and the video you want — the team reviews every application.",
  alternates: { canonical: "/free-video" },
};

export default function FreeVideoPage() {
  return (
    <main className="min-h-dvh bg-paper px-4 pb-24 pt-8 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[980px]">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="POWER home">
            <LogoMark className="h-8 w-8" /> POWER
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-stone hover:text-ink">
            <ArrowLeft size={15} /> Back to POWER
          </Link>
        </div>

        <div className="mb-10 mt-16 max-w-2xl">
          <p className="eyebrow mb-5 inline-flex items-center gap-2">
            <Gift size={14} className="text-crimson" /> Free video
          </p>
          <h1 className="display text-[clamp(2.4rem,6vw,4.8rem)]">
            Apply for a <span className="font-bold">free video.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-stone">
            Want to see what POWER can do for your content — on us? Tell us about your channel and the video you have in mind. The team reviews every application personally and
            emails you if it&apos;s a fit.
          </p>
          <ol className="mt-7 grid gap-3 text-[13.5px] sm:grid-cols-3">
            {["Apply below — takes 2 minutes", "We review it and email you", "Chosen? We edit your video, free"].map((t, i) => (
              <li key={t} className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 hairline">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink font-mono text-[11px] text-white">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        </div>

        <FreeVideoForm />
      </div>
    </main>
  );
}
