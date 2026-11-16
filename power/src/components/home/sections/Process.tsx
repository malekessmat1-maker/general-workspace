"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, CreditCard, Download, FileSignature, Package, Send, Sparkles, UploadCloud } from "lucide-react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useMediaQuery, useReducedMotion } from "./hooks";

interface Stage {
  n: string;
  title: string;
  body: string;
  Icon: typeof Package;
  Scene: (p: { on: boolean }) => ReactNode;
  note?: string;
}

const t = (on: boolean, d = 0) => ({ transition: `all 700ms cubic-bezier(0.16,1,0.3,1) ${on ? d : 0}ms` });

const STAGES: Stage[] = [
  {
    n: "01",
    title: "Choose your package",
    body: "Pick the long-form or short-form package that fits what you need.",
    Icon: Package,
    Scene: ({ on }) => (
      <div className="flex h-full items-end justify-center gap-2 pb-2">
        {["Starter", "Growth", "Full Power"].map((x, i) => (
          <div key={x} className={`flex h-[70%] w-[28%] flex-col justify-between rounded-xl p-2.5 ${i === 2 ? "bg-ink text-white" : "bg-white hairline"}`} style={{ ...t(on, i * 80), transform: on && i === 2 ? "translateY(-14px)" : "none", boxShadow: on && i === 2 ? "0 0 0 2px #e31737, 0 20px 40px -20px rgba(227,23,55,0.6)" : "none" }}>
            <span className="text-[9px] font-medium">{x}</span>
            <span className="block h-1 w-2/3 rounded bg-current opacity-20" />
          </div>
        ))}
      </div>
    ),
  },
  {
    n: "02",
    title: "Checkout",
    body: "Pay securely through our connected payment provider.",
    Icon: CreditCard,
    Scene: ({ on }) => (
      <div className="relative h-full">
        <div className="absolute inset-x-[12%] bottom-3 h-[38%] rounded-xl bg-white hairline">
          <span className="absolute inset-x-[15%] top-3 h-1.5 rounded bg-ink/80" />
          <span className="absolute bottom-3 left-[15%] font-mono text-[8px] uppercase tracking-[0.14em] text-stone">Secure checkout · USD</span>
        </div>
        <div className="absolute left-1/2 h-[42%] w-[56%] -translate-x-1/2 rounded-xl bg-gradient-to-br from-crimson to-burgundy p-2.5 shadow-xl" style={{ ...t(on), top: on ? "26%" : "4%", transform: `translateX(-50%) rotate(${on ? 0 : -8}deg)` }}>
          <span className="block h-3 w-4 rounded-sm bg-white/70" />
          <span className="mt-3 block font-mono text-[8px] tracking-[0.2em] text-white/80">•••• •••• ••••</span>
        </div>
      </div>
    ),
  },
  {
    n: "03",
    title: "Style test",
    body: "Pick your captions, motion graphics and references in BOOSTER.",
    Icon: FileSignature,
    Scene: ({ on }) => (
      <div className="mx-auto flex h-full w-[70%] flex-col gap-1.5 rounded-xl bg-white p-3 hairline">
        {[90, 70, 84, 60].map((w, i) => (
          <span key={i} className="h-1 rounded bg-ink/20" style={{ width: `${w}%` }} />
        ))}
        <svg viewBox="0 0 120 30" className="mt-auto h-8 w-full" aria-hidden="true">
          <path d="M4 22 C 18 4, 22 30, 34 14 S 52 8, 58 20 S 80 6, 92 16 L 116 12" fill="none" stroke="#e31737" strokeWidth="2" strokeLinecap="round" strokeDasharray="180" style={{ strokeDashoffset: on ? 0 : 180, transition: `stroke-dashoffset 1.2s ease ${on ? 200 : 0}ms` }} />
          <line x1="4" y1="27" x2="116" y2="27" stroke="#0b0b0d" strokeOpacity="0.2" />
        </svg>
      </div>
    ),
  },
  {
    n: "04",
    title: "Upload",
    body: "Your dedicated portal takes footage, briefs, references and assets.",
    Icon: UploadCloud,
    Scene: ({ on }) => (
      <div className="relative h-full">
        {[0, 1, 2].map((i) => (
          <span key={i} className="absolute h-[30%] w-[22%] rounded-lg bg-ink" style={{ ...t(on, i * 120), left: `${22 + i * 20}%`, top: on ? "8%" : "52%", opacity: on ? 1 : 0.3 }}>
            <span className="absolute inset-1.5 rounded bg-gradient-to-br from-crimson/80 to-burgundy" />
          </span>
        ))}
        <div className="absolute inset-x-[10%] bottom-2 rounded-xl bg-white p-2.5 hairline">
          <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-stone">Uploading footage</span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded bg-mist">
            <span className="block h-full rounded bg-crimson" style={{ width: on ? "100%" : "8%", transition: "width 1.6s ease" }} />
          </span>
        </div>
      </div>
    ),
  },
  {
    n: "05",
    title: "Production",
    body: "BOOST, our internal assistant, coordinates the production pipeline.",
    Icon: Sparkles,
    Scene: ({ on }) => (
      <div className="flex h-full items-center justify-between px-2">
        {["Brief", "Edit", "Render"].map((x, i) => (
          <div key={x} className="flex flex-1 items-center">
            <span className={`grid h-12 w-12 place-items-center rounded-2xl text-[9px] font-medium ${on ? "bg-ink text-white" : "bg-white hairline"}`} style={{ ...t(on, i * 220), boxShadow: on ? "0 0 0 4px rgba(227,23,55,0.15)" : "none" }}>
              {x}
            </span>
            {i < 2 && (
              <span className="mx-1 h-[2px] flex-1 overflow-hidden rounded bg-line">
                <span className="block h-full bg-crimson" style={{ width: on ? "100%" : "0%", transition: `width 600ms ease ${on ? i * 220 + 200 : 0}ms` }} />
              </span>
            )}
          </div>
        ))}
      </div>
    ),
  },
  {
    n: "06",
    title: "Quality review",
    body: "POWER reviews every output, manages revisions and confirms quality.",
    Icon: BadgeCheck,
    Scene: ({ on }) => (
      <div className="flex h-full gap-3">
        <div className="relative flex-1 overflow-hidden rounded-xl bg-gradient-to-br from-char to-burgundy">
          <span className="absolute inset-[18%] rounded-lg border border-white/30" />
        </div>
        <ul className="flex w-[44%] flex-col justify-center gap-2">
          {["Pacing", "Color", "Audio", "Captions"].map((x, i) => (
            <li key={x} className="flex items-center gap-2 text-[10px]">
              <span className={`grid h-4 w-4 place-items-center rounded-full text-[8px] text-white ${on ? "bg-crimson" : "bg-line"}`} style={t(on, i * 150)}>
                ✓
              </span>
              {x}
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    n: "07",
    title: "Delivery",
    body: "Finished video files arrive in your portal, ready to download.",
    Icon: Download,
    Scene: ({ on }) => (
      <div className="flex h-full flex-col justify-center gap-2">
        {["Episode_04_final.mp4", "Episode_04_vertical.mp4"].map((f, i) => (
          <div key={f} className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 hairline" style={{ ...t(on, i * 150), transform: on ? "none" : "translateX(30px)", opacity: on ? 1 : 0.3 }}>
            <span className="truncate text-[10px] font-medium">{f}</span>
            <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-white">
              <Download size={11} />
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    n: "08",
    title: "Publishing",
    body: "For eligible packages, POWER handles account setup, scheduling and publishing.",
    note: "Short-form Full Power",
    Icon: Send,
    Scene: ({ on }) => (
      <div className="flex h-full items-center justify-center gap-3">
        <div className="relative aspect-[9/16] h-full overflow-hidden rounded-xl bg-ink">
          <span className="absolute inset-0 bg-[radial-gradient(circle_at_40%_30%,rgba(227,23,55,0.7),transparent_65%)]" />
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-white" style={{ ...t(on, 300), background: on ? "#e31737" : "rgba(255,255,255,0.15)" }}>
            {on ? "Posted" : "Scheduled"}
          </span>
        </div>
      </div>
    ),
  },
];

export function Process() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const token = useRef<HTMLDivElement>(null);
  const mobileTok = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (reduced) {
      setActive(STAGES.length - 1);
      return;
    }
    const set = (i: number) => {
      if (i !== activeRef.current) {
        activeRef.current = i;
        setActive(i);
      }
    };
    // Both layouts are always in the DOM (CSS shows one), so page height never jumps after load.
    // JS only decides which one to animate.
    const ctx = gsap.context(() => {
      if (desktop && track.current) {
        const tr = track.current;
        const dist = () => Math.max(0, tr.scrollWidth - window.innerWidth + 80);
        gsap.to(tr, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.25,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              set(Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length * 0.999)));
              if (token.current) gsap.set(token.current, { y: Math.sin(self.progress * Math.PI * 8) * 18, rotate: gsap.utils.clamp(-12, 12, self.getVelocity() / 300) });
            },
          },
        });
      } else if (!desktop) {
        const cards = gsap.utils.toArray<HTMLElement>("[data-stage-card]", el);
        cards.forEach((c, i) => ScrollTrigger.create({ trigger: c, start: "top 60%", end: "bottom 60%", onToggle: (st) => st.isActive && set(i) }));
        if (mobileTok.current && rail.current) {
          const r = rail.current;
          // transform (not `top`) so the token moves on the compositor without re-layout
          gsap.fromTo(
            mobileTok.current,
            { y: 0 },
            { y: () => r.offsetHeight, ease: "none", scrollTrigger: { trigger: r, start: "top 60%", end: "bottom 60%", scrub: 0.25, invalidateOnRefresh: true } },
          );
        }
      }
    }, el);
    return () => ctx.revert();
  }, [desktop, reduced]);

  const TokenIcon = STAGES[active].Icon;
  const tokenEl = (ref: React.Ref<HTMLDivElement>) => (
    <div ref={ref} className="pointer-events-none relative z-20 grid h-16 w-16 place-items-center will-change-transform" aria-hidden="true">
      <span className="absolute inset-0 rounded-[20px] bg-crimson/20" style={{ boxShadow: "0 0 22px 4px rgba(227,23,55,0.22)" }} />
      <span className="relative grid h-14 w-14 place-items-center rounded-[18px] bg-gradient-to-br from-[#ff4d63] via-crimson to-burgundy text-white shadow-[0_18px_40px_-12px_rgba(227,23,55,0.8)] ring-1 ring-white/40">
        <TokenIcon size={22} key={active} className="animate-[pulse-dot_1.6s_ease-in-out_1]" />
      </span>
    </div>
  );
  const title = (
    <>
      From checkout to <span className="font-bold">published.</span>
    </>
  );

  return (
    <section ref={root} id="how-it-works" aria-labelledby="process-title" className="relative scroll-mt-0 bg-paper lg:h-[420vh] motion-reduce:lg:h-auto">
      <h2 id="process-title" className="sr-only">
        How POWER works: from checkout to published
      </h2>

      {/* Desktop: pinned horizontal journey */}
      <div className="sticky top-0 hidden h-screen flex-col justify-center overflow-hidden pt-[84px] lg:flex motion-reduce:lg:hidden">
        <div className="mx-auto mb-6 flex w-full max-w-[1360px] items-end justify-between px-10 [@media(min-height:860px)]:mb-10">
          <div>
            <p className="eyebrow mb-4">How POWER works · 05</p>
            <p aria-hidden="true" className="display text-[clamp(2.6rem,5vw,4.6rem)]">
              {title}
            </p>
          </div>
          <p className="font-mono text-[12px] text-stone" aria-live="polite">
            <span className="text-ink">{STAGES[active].n}</span> / 08 · {STAGES[active].title}
          </p>
        </div>
        <div className="relative">
          <svg className="pointer-events-none absolute left-0 top-[18px] h-10 w-full" preserveAspectRatio="none" viewBox="0 0 100 10" aria-hidden="true">
            <path d="M0 5 Q 6 0 12.5 5 T 25 5 T 37.5 5 T 50 5 T 62.5 5 T 75 5 T 87.5 5 T 100 5" fill="none" stroke="#0b0b0d" strokeOpacity="0.12" strokeWidth="0.15" strokeDasharray="0.6 0.6" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="absolute left-[max(40px,calc((100vw-1360px)/2+40px))] top-[6px] z-20">{tokenEl(token)}</div>
          <div ref={track} className="flex gap-5 pl-[max(40px,calc((100vw-1360px)/2+40px))] pt-20 will-change-transform">
            {STAGES.map((s, i) => (
              <StageCard key={s.n} s={s} on={i <= active} current={i === active} />
            ))}
            <div className="w-[20vw] shrink-0" />
          </div>
        </div>
      </div>

      {/* Mobile / tablet (and reduced motion): vertical journey */}
      <div className="px-4 py-24 sm:px-6 md:py-32 lg:hidden motion-reduce:lg:block">
        <div className="mx-auto max-w-2xl">
          <p className="eyebrow mb-4">How POWER works · 05</p>
          <p aria-hidden="true" className="display mb-12 text-[clamp(2.4rem,9vw,4rem)]">
            {title}
          </p>
          <div className="relative grid grid-cols-[48px_1fr] gap-4">
            <div ref={rail} data-mobile-rail className="relative">
              <span className="absolute bottom-0 left-1/2 top-0 w-px -translate-x-1/2 bg-line" />
              <div className={`absolute left-1/2 z-10 ${reduced ? "top-full" : "top-0"}`} style={{ marginLeft: -32, marginTop: -32 }}>
                {tokenEl(mobileTok)}
              </div>
            </div>
            <div className="space-y-4">
              {STAGES.map((s, i) => (
                <div key={s.n} data-stage-card>
                  <StageCard s={s} on={i <= active} current={i === active} mobile />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StageCard({ s, on, current, mobile }: { s: Stage; on: boolean; current: boolean; mobile?: boolean }) {
  return (
    <article
      className={`relative flex shrink-0 flex-col rounded-[26px] bg-white p-6 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${mobile ? "w-full" : "h-[clamp(370px,calc(100vh-340px),440px)] w-[340px]"} ${current ? "shadow-[0_40px_80px_-40px_rgba(11,11,13,0.45)]" : "hairline"}`}
      style={{ opacity: on ? 1 : 0.55 }}
      aria-current={current ? "step" : undefined}
    >
      <div className="flex items-center justify-between">
        <span className={`font-mono text-[12px] ${current ? "text-crimson" : "text-stone"}`}>{s.n}</span>
        {s.note && <span className="rounded-full bg-paper px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-stone">Eligible: {s.note}</span>}
      </div>
      <div className={`my-5 rounded-2xl bg-paper p-4 ${mobile ? "h-36" : "h-[clamp(128px,calc(100vh-610px),176px)]"}`} aria-hidden="true">
        <s.Scene on={current || (mobile ? on : false)} />
      </div>
      <h3 className="text-[1.45rem] font-medium leading-tight tracking-[-0.035em]">{s.title}</h3>
      <p className="mt-2 text-[14px] leading-relaxed text-stone">{s.body}</p>
    </article>
  );
}
