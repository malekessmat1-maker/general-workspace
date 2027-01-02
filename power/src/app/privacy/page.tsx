import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { PRIVACY } from "@/lib/privacy";
import { SUPPORT_EMAIL } from "@/lib/refundPolicy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How POWER Studios collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy" },
};

const List = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-crimson">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-paper px-4 py-10 text-ink sm:px-6 md:py-16 lg:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex items-center gap-2 text-[14px] font-medium" aria-label="Back to POWER home">
          <LogoMark className="h-8 w-8" /> POWER
        </Link>
        <h1 className="mt-12 text-[clamp(2.2rem,6vw,3.6rem)] font-medium leading-[1.02] tracking-[-0.045em]">{PRIVACY.title}</h1>
        <p className="mt-4 font-mono text-[12px] uppercase tracking-[0.16em] text-stone">{PRIVACY.effective}</p>
        <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-char">
          {PRIVACY.intro.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
        <div className="mt-10 space-y-9">
          {PRIVACY.sections.map((s) => (
            <section key={s.h}>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{s.h}</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-char">
                {s.p?.map((t) => <p key={t}>{t}</p>)}
                {s.list && <List items={s.list} />}
                {s.p2?.map((t) => <p key={t}>{t}</p>)}
                {s.list2 && <List items={s.list2} />}
              </div>
            </section>
          ))}
        </div>
        <p className="mt-10 text-[13.5px] text-stone">
          See also our{" "}
          <Link href="/terms" className="font-medium text-ink underline decoration-crimson underline-offset-4">
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link href="/refund-policy" className="font-medium text-ink underline decoration-crimson underline-offset-4">
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>
        <div className="mt-8 flex flex-col gap-4 rounded-[22px] bg-ink px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14.5px] text-white/70">Privacy questions or requests? Email <span className="font-medium text-white">{SUPPORT_EMAIL}</span>.</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-ink">
            <Mail size={15} /> Email POWER
          </a>
        </div>
      </div>
    </main>
  );
}
