import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";

const COLS = [
  {
    h: "Studio",
    links: [
      ["Work", "/#work"],
      ["Motion", "/#motion"],
      ["Services", "/#services"],
      ["About", "/#about"],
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
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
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
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-[12px] text-white/45 sm:flex-row">
          <p>© {new Date().getFullYear()} POWER. All rights reserved.</p>
          <p>Prices in USD.</p>
        </div>
      </div>
    </footer>
  );
}
