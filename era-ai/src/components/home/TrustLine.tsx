import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { RENDER_RETENTION_HOURS } from "@/lib/render/status";

/**
 * The privacy promise, in one band. Every sentence is from the Privacy Policy (src/app/privacy/page.tsx): video is never
 * used for training (the opt-in "Help improve Era's editor" covers edit timelines and transcripts, never the video),
 * footage is kept until the customer deletes it, account data is deleted within 30 days of closing the account, and
 * rendered video files are deleted RENDER_RETENTION_HOURS after the render finishes (lib/render/status.ts, the sweep).
 * Change this only together with the policy.
 */
export function TrustLine() {
  return (
    <section aria-labelledby="trust-title" className="border-t border-line bg-surface">
      <div className="container-era flex flex-col gap-5 py-10 md:flex-row md:items-center md:gap-8 md:py-12">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-raised text-accent-ink ring-1 ring-line">
          <ShieldCheck className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="trust-title" className="font-display text-2xl font-semibold tracking-[-0.02em]">
            Your videos are never used to train AI.
          </h2>
          <p className="mt-2 max-w-3xl text-ink-2">
            Your footage stays private to your account and is kept until you delete it or close your account. Delete any project yourself in My projects; closed accounts are deleted within 30 days. Rendered video files are deleted {RENDER_RETENTION_HOURS} hours after they finish (render again any time at no extra cost).
          </p>
        </div>
        <Link href="/privacy" className="inline-flex h-11 shrink-0 items-center rounded-full border border-line-strong px-5 text-[0.9375rem] font-medium hover:border-ink">
          Read the privacy policy
        </Link>
      </div>
    </section>
  );
}
