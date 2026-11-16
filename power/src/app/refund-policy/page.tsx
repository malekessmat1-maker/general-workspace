import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { RefundPolicyBody } from "@/components/home/RefundPolicyBody";
import { REFUND_POLICY, SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/refundPolicy";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: "POWER Studios' refund and cancellation policy for video editing, content creation and marketing services.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  return (
    <main className="min-h-screen bg-paper px-4 py-10 text-ink sm:px-6 md:py-16 lg:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex items-center gap-2 text-[14px] font-medium" aria-label="Back to POWER home">
          <LogoMark className="h-8 w-8" /> POWER
        </Link>
        <h1 className="mt-12 text-[clamp(2.2rem,6vw,3.6rem)] font-medium leading-[1.02] tracking-[-0.045em]">{REFUND_POLICY.title}</h1>
        <div className="mt-10">
          <RefundPolicyBody />
        </div>
        <div className="mt-12 flex flex-col gap-4 rounded-[22px] bg-ink px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14.5px] text-white/70">Questions about a refund or cancellation? Email our support team at <span className="font-medium text-white">{SUPPORT_EMAIL}</span> or call {SUPPORT_PHONE}.</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-ink">
            <Mail size={15} /> Email POWER
          </a>
        </div>
      </div>
    </main>
  );
}
