import Link from "next/link";
import { ArrowUpRight, Lock, Mail } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { RefundPolicyBody } from "@/components/home/RefundPolicyBody";
import { REFUND_POLICY, SUPPORT_EMAIL } from "@/lib/refundPolicy";
import { SOCIAL } from "@/lib/social";

const COLS = [
  {
    h: "Studio",
    links: [
      ["Work", "/#work"],
      ["Services", "/#services"],
      ["About", "/#about"],
    ],
  },
  {
    h: "Services",
    links: [
      ["YouTube video editing", "/services/youtube-video-editing"],
      ["Short-form editing", "/services/short-form-video-editing"],
      ["Podcast editing", "/services/podcast-video-editing"],
      ["Motion graphics", "/services/motion-graphics"],
      ["Blender 3D animation", "/services/blender-3d-animation"],
    ],
  },
  {
    h: "Start",
    links: [
      ["Pricing", "/#pricing"],
      ["How it works", "/#how-it-works"],
      ["Get started", "/#pricing"],
      ["FAQ", "/#faq"],
    ],
  },
  {
    h: "Clients",
    links: [
      ["Client portal", "/portal"],
      ["Sign in", "/login"],
      ["BOOST", "/#boost"],
      ["Contact", "/#contact"],
      ["Refund policy", "/refund-policy"],
      ["Terms & Conditions", "/terms"],
      ["Privacy Policy", "/privacy"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="overflow-hidden bg-ink px-4 pb-8 pt-20 text-white sm:px-6 md:pt-28 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="grid gap-12 md:grid-cols-[1.2fr_2fr]">
          <div>
            <LogoMark className="h-10 w-10" color="#fff" />
            <p className="mt-6 max-w-xs text-[15px] leading-relaxed text-white/55">From the first frame to the final post — content that commands attention.</p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="POWER Studios on social media">
              {SOCIAL.map((s) => (
                <li key={s.name}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="me noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-[13.5px] font-medium text-white transition hover:bg-white/15"
                  >
                    {s.name} <span className="text-white/50">{s.handle}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((c) => (
              <div key={c.h}>
                <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-white/40">{c.h}</p>
                <ul className="space-y-2.5">
                  {c.links.map(([l, href]) => (
                    <li key={l}>
                      <Link href={href} className="text-[15px] text-white/80 transition-colors hover:text-white">
                        {l}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p aria-hidden="true" className="mt-20 select-none text-center text-[clamp(5rem,24vw,22rem)] font-bold leading-[0.8] tracking-[-0.07em] text-white">
          POWER<span className="text-crimson">.</span>
        </p>

        {/* Refund & cancellation policy */}
        <details id="refund-policy" className="group mt-16 scroll-mt-24 rounded-[22px] border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 md:px-8 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-mono text-[11px] uppercase tracking-[0.18em] text-white/40">Policy</span>
              <span className="mt-1 block text-[17px] font-medium tracking-tight text-white md:text-[19px]">{REFUND_POLICY.title}</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[20px] leading-none text-white transition-transform duration-300 group-open:rotate-45" aria-hidden="true">+</span>
          </summary>
          <div className="border-t border-white/10 px-6 pb-8 pt-6 md:px-8">
            <div className="max-w-3xl">
              <RefundPolicyBody dark />
              <Link href="/refund-policy" className="mt-6 inline-flex items-center gap-1.5 text-[14px] text-white/70 underline-offset-4 hover:text-white hover:underline">
                Open as a full page <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </details>

        {/* Main support contact */}
        <div className="mt-6 flex flex-col gap-6 rounded-[22px] bg-white px-6 py-7 text-ink md:flex-row md:items-center md:justify-between md:px-8">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone">Support</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 block break-all text-[22px] font-medium tracking-tight hover:text-crimson md:text-[26px]">
              {SUPPORT_EMAIL}
            </a>
            <p className="mt-2 text-[14.5px] leading-relaxed text-stone">
              Email POWER&apos;s support team about orders, deliveries, revisions, billing or anything else, and a real person from the team will reply.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row md:shrink-0">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-white transition-transform hover:scale-[1.02]">
              <Mail size={16} /> Email POWER
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-[12px] text-white/45 sm:flex-row">
          <p>© {new Date().getFullYear()} POWER. All rights reserved.</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/refund-policy" className="hover:text-white">Refund &amp; Cancellation Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms &amp; Conditions</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <span>Prices in USD.</span>
          </p>
        </div>
        <div className="mt-6 flex justify-center">
          <Link
            href="/admin-login"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-4 text-[12px] font-medium text-white/60 transition-colors hover:border-white/40 hover:text-white"
          >
            <Lock size={13} /> Admin login
          </Link>
        </div>
      </div>
    </footer>
  );
}
