"use client";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { SplitReveal, Rise } from "@/components/ui/Reveal";
import { scrollToHash } from "@/components/SmoothScroll";
import { Dialog } from "./Dialog";
import { LoopVideo } from "./media/LoopVideo";

interface Service {
  n: string;
  title: string;
  line: string;
  body: string;
  points: string[];
  includedIn: string;
  Visual: (p: { active: boolean }) => ReactNode;
  span: string;
}

/* ---------- service-specific visuals (each illustrates the actual service) ---------- */

function TimelineVisual({ active }: { active: boolean }) {
  const rows = [
    [8, 20, 14, 30, 16],
    [22, 12, 36, 18],
    [14, 28, 10, 24, 12],
  ];
  const colors = ["bg-crimson", "bg-ink", "bg-warm"];
  return (
    <div className="relative h-full w-full rounded-2xl bg-white p-4 hairline">
      <div className="mb-3 flex justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-stone">
        <span>Seq · Long-form</span>
        <span>{active ? "Playing" : "Paused"}</span>
      </div>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-1">
            {r.map((w, j) => (
              <span
                key={j}
                className={`h-5 rounded-[4px] ${colors[i]} transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]`}
                style={{ width: `${w}%`, transform: active ? `translateX(${(j % 2 ? -1 : 1) * 2}px)` : "none", opacity: i === 2 ? 0.7 : 1 }}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="svc-playhead absolute bottom-3 top-9 w-[2px] bg-crimson" style={{ left: "12%", animationPlayState: active ? "running" : "paused" }}>
        <span className="absolute -left-[5px] -top-1 h-3 w-3 rotate-45 bg-crimson" />
      </span>
    </div>
  );
}

const PHONES = [
  { poster: "/media/phone-side.jpg", tilt: -1 },
  { poster: "/media/short-creator.jpg", tilt: 0, src: "/media/short-creator.mp4" },
  { poster: "/media/short-host.jpg", tilt: 1 },
];

function VerticalVisual({ active }: { active: boolean }) {
  return (
    <div className="flex h-full items-center justify-center gap-3">
      {PHONES.map((ph, i) => (
        <div
          key={i}
          className={`relative aspect-[9/16] h-[88%] overflow-hidden rounded-[14px] bg-ink ring-1 ring-black/10 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${i === 1 ? "z-10 shadow-[0_18px_40px_-16px_rgba(11,11,13,0.55)]" : ""}`}
          style={{ transform: active ? `translateY(${i === 1 ? -6 : 4}px) rotate(${ph.tilt * 5}deg)` : `rotate(${ph.tilt * 2.5}deg)` }}
        >
          {ph.src ? (
            <LoopVideo src={ph.src} poster={ph.poster} active={active} style={{ filter: "contrast(1.08) saturate(1.12)" }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ph.poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          )}
          {i !== 1 && <div className="absolute inset-0 bg-black/35" />}
          {i === 1 && (
            <div className="svc-captions absolute inset-x-0 top-[47%] h-5 overflow-hidden text-center text-[10px] font-extrabold uppercase leading-5 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]" style={{ animationPlayState: active ? "running" : "paused" }}>
              <div className="svc-caption-roll">
                <p className="h-5">Stop</p>
                <p className="h-5"><span className="rounded-[3px] bg-crimson px-1">scrolling.</span></p>
                <p className="h-5">Watch</p>
                <p className="h-5"><span className="rounded-[3px] bg-crimson px-1">this.</span></p>
              </div>
            </div>
          )}
          <span className="absolute inset-x-2 top-2 h-[2px] rounded bg-white/35">
            <span className="svc-progress block h-full rounded bg-white" style={{ animationPlayState: active && i === 1 ? "running" : "paused" }} />
          </span>
        </div>
      ))}
    </div>
  );
}

function ObjectVisual({ active }: { active: boolean }) {
  const faces = [
    "rotateY(0deg)",
    "rotateY(90deg)",
    "rotateY(180deg)",
    "rotateY(-90deg)",
    "rotateX(90deg)",
    "rotateX(-90deg)",
  ];
  return (
    <div className="flex h-full items-center justify-center [perspective:600px]">
      <div className="svc-cube relative h-24 w-24 [transform-style:preserve-3d]" style={{ animationDuration: active ? "4s" : "18s" }}>
        {faces.map((f, i) => (
          <span
            key={i}
            className="absolute inset-0 rounded-xl border border-white/40"
            style={{
              transform: `${f} translateZ(48px)`,
              background: i % 3 === 0 ? "linear-gradient(135deg,#ff6b81,#e31737 50%,#690e22)" : i % 3 === 1 ? "linear-gradient(135deg,#ffffff,#a8a49d)" : "linear-gradient(135deg,#2a2a31,#0b0b0d)",
              boxShadow: "inset 0 0 20px rgba(255,255,255,0.25)",
            }}
          />
        ))}
      </div>
      <span className="absolute bottom-6 h-3 w-28 rounded-[50%] bg-ink/20 blur-md" />
    </div>
  );
}

function CalendarVisual({ active }: { active: boolean }) {
  return (
    <div className="h-full rounded-2xl bg-white p-4 hairline">
      <div className="mb-2 grid grid-cols-7 gap-1 font-mono text-[8px] text-stone">
        {"MTWTFSS".split("").map((d, i) => (
          <span key={i} className="text-center">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 28 }).map((_, i) => {
          const planned = [2, 4, 9, 11, 13, 16, 18, 23, 25, 27].includes(i);
          const hero = [9, 23].includes(i);
          return (
            <span
              key={i}
              className={`aspect-square rounded-[5px] transition-all duration-500 ${planned ? (hero ? "bg-crimson" : "bg-ink") : "bg-mist"}`}
              style={{ transitionDelay: active ? `${i * 25}ms` : "0ms", transform: planned && active ? "scale(1)" : planned ? "scale(0.55)" : "scale(1)", opacity: planned && !active ? 0.35 : 1 }}
            />
          );
        })}
      </div>
    </div>
  );
}

function ScriptVisual({ active }: { active: boolean }) {
  const lines = [62, 88, 74, 40, 0, 82, 70, 90, 55];
  return (
    <div className="relative mx-auto h-full max-w-[220px] rounded-xl bg-white px-5 py-4 shadow-[0_20px_40px_-24px_rgba(0,0,0,0.4)] hairline">
      <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-crimson">Hook · 0:00</p>
      <div className="mt-2 space-y-[7px]">
        {lines.map((w, i) =>
          w === 0 ? (
            <p key={i} className="pt-1 font-mono text-[8px] uppercase tracking-[0.16em] text-stone">
              Scene 2
            </p>
          ) : (
            <span key={i} className="block h-[5px] rounded bg-ink/80 transition-[width] duration-700 ease-out" style={{ width: active ? `${w}%` : `${Math.min(w, 18)}%`, transitionDelay: active ? `${i * 90}ms` : "0ms", opacity: i < 4 ? 1 : 0.5 }} />
          ),
        )}
      </div>
      <span className="svc-caret absolute bottom-4 right-5 h-3 w-[2px] bg-crimson" />
    </div>
  );
}

function QueueVisual({ active }: { active: boolean }) {
  const posts = [
    { t: "Reel · Episode clip", s: "Posted", c: "bg-crimson text-white" },
    { t: "Short · Hook test A", s: "Scheduled", c: "bg-ink text-white" },
    { t: "TikTok · Series pt. 2", s: "Scheduled", c: "bg-ink text-white" },
    { t: "Short · Recap", s: "Queued", c: "bg-mist text-ink" },
  ];
  return (
    <div className="h-full overflow-hidden rounded-2xl bg-white p-3 hairline">
      <div className={`space-y-2 transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] ${active ? "-translate-y-[44px]" : ""}`}>
        {[...posts, posts[0]].map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-6 w-4 shrink-0 rounded-[4px] bg-ink/90" />
              <span className="truncate text-[11px] font-medium">{p.t}</span>
            </span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${p.c}`}>{p.s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const SERVICES: Service[] = [
  {
    n: "01",
    title: "Long-form editing",
    line: "YouTube videos, podcasts, interviews, educational and creator content.",
    body: "Professional editing that turns long recordings into videos people finish. We shape the story, tighten the pacing and finish every detail.",
    points: ["Story structure and pacing", "Color correction and audio cleanup", "Graphics and motion elements as needed", "Delivery optimized for your platform"],
    includedIn: "All long-form packages — Starter, Growth and Full Power.",
    Visual: TimelineVisual,
    span: "md:col-span-7",
  },
  {
    n: "02",
    title: "Short-form editing",
    line: "Built for Reels, TikTok, YouTube Shorts and other short-form platforms.",
    body: "Vertical edits designed to hold attention from the first second — new short-form pieces or repurposed moments from your long-form content.",
    points: ["Vertical-first framing", "Repurposing from your content", "Packaging built for each platform", "Volume tiers from 15 to 60 videos"],
    includedIn: "All short-form packages — Starter, Growth and Full Power.",
    Visual: VerticalVisual,
    span: "md:col-span-5",
  },
  {
    n: "03",
    title: "Motion design",
    line: "Motion graphics, animated illustration, kinetic type and Blender 3D.",
    body: "Premium motion graphics, animated illustrations, visual explanations, kinetic typography and advanced Blender animation that make ideas easy to see.",
    points: ["Kinetic typography", "Animated explanations and illustrations", "Advanced Blender 3D animation", "Brand-consistent motion systems"],
    includedIn: "Graphics and motion elements in every long-form package; advanced Blender 3D in Long-form Full Power.",
    Visual: ObjectVisual,
    span: "md:col-span-4",
  },
  {
    n: "04",
    title: "Content strategy",
    line: "Ideas, hook optimization, repurposing and publishing direction.",
    body: "Support for growing your content: what to make, how to open it, how to repurpose it and where to publish it.",
    points: ["Content ideas", "Hook optimization and variation testing", "Repurposing strategy", "Publishing direction"],
    includedIn: "Long-form Growth and Full Power; marketing support in Short-form Full Power.",
    Visual: CalendarVisual,
    span: "md:col-span-4",
  },
  {
    n: "05",
    title: "Content production support",
    line: "Ideas and scripts for clients who don't have footage yet.",
    body: "No footage yet? We develop the ideas and write the scripts before you record. Already have footage? You can buy editing on its own — no scripting needed.",
    points: ["Video ideas", "Scriptwriting before recording", "Hooks written into the script", "Editing-only option if you have footage"],
    includedIn: "Scripts are included in Long-form Growth and Full Power.",
    Visual: ScriptVisual,
    span: "md:col-span-4",
  },
  {
    n: "06",
    title: "Distribution",
    line: "Account setup, posting, scheduling and distribution support.",
    body: "For packages that include it, POWER sets up the accounts you need and handles posting and scheduling — with your authorization, on your accounts.",
    points: ["Social account creation where required", "Posting and scheduling", "Automation of eligible publishing workflows", "Content distribution support"],
    includedIn: "Short-form Full Power only.",
    Visual: QueueVisual,
    span: "md:col-span-12 lg:col-span-12",
  },
];

export function Services() {
  const [active, setActive] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const svc = open !== null ? SERVICES[open] : null;

  return (
    <section id="services" aria-labelledby="services-title" className="scroll-mt-24 bg-paper px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <style>{`
        @keyframes svc-play { from { left: 4%; } to { left: 94%; } }
        .svc-playhead { animation: svc-play 3.2s linear infinite; }
        @keyframes svc-roll { 0%,20% { transform: translateY(0) } 25%,45% { transform: translateY(-20px) } 50%,70% { transform: translateY(-40px) } 75%,95% { transform: translateY(-60px) } 100% { transform: translateY(0) } }
        .svc-caption-roll { animation: svc-roll 3.6s cubic-bezier(.7,0,.2,1) infinite; animation-play-state: inherit; }
        .svc-captions { animation: none; }
        @keyframes svc-prog { from { width: 0 } to { width: 100% } }
        .svc-progress { animation: svc-prog 3.6s linear infinite; }
        @keyframes svc-spin { from { transform: rotateX(-24deg) rotateY(0deg) } to { transform: rotateX(-24deg) rotateY(360deg) } }
        .svc-cube { animation: svc-spin 18s linear infinite; }
        @keyframes svc-blink { 50% { opacity: 0 } }
        .svc-caret { animation: svc-blink 1s steps(1) infinite; }
      `}</style>
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-12 grid gap-6 md:mb-16 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <p className="eyebrow mb-5">Services · 03</p>
            <SplitReveal as="h2" text="Everything your content needs. Nothing it doesn't." className="display text-[clamp(2.4rem,6vw,5.2rem)]" bold={["needs"]} />
          </div>
          <p className="max-w-md text-[15px] leading-relaxed text-stone md:justify-self-end">Six disciplines, one studio. Hover or tap a module to see the work in motion, then open it for the details.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          {SERVICES.map((s, i) => {
            const isActive = active === i;
            const V = s.Visual;
            return (
              <Rise key={s.n} delay={(i % 3) * 0.06} className={s.span}>
                <article
                  className={`group relative flex h-full flex-col overflow-hidden rounded-[28px] bg-white p-6 transition-shadow duration-500 hairline md:p-8 ${isActive ? "shadow-[0_30px_60px_-30px_rgba(11,11,13,0.35)]" : ""} ${i === 5 ? "md:flex-row md:items-center md:gap-10" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                >
                  <div className={`flex flex-col ${i === 5 ? "md:w-[42%]" : ""}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] text-stone">{s.n}</span>
                      <span className={`h-2 w-2 rounded-full transition-colors duration-500 ${isActive ? "bg-crimson" : "bg-line"}`} />
                    </div>
                    <h3 className="mt-6 text-[clamp(1.6rem,2.6vw,2.2rem)] font-medium leading-[1.05] tracking-[-0.04em]">{s.title}</h3>
                    <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-stone">{s.line}</p>
                  </div>
                  <div className={`relative my-6 h-44 md:h-48 ${i === 5 ? "md:my-0 md:h-44 md:flex-1" : ""}`} aria-hidden="true">
                    <V active={isActive} />
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(i);
                    }}
                    className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-paper px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-ink hover:text-white md:self-start"
                    aria-label={`Details: ${s.title}`}
                  >
                    <Plus size={14} /> Details
                  </button>
                </article>
              </Rise>
            );
          })}
        </div>
        <p className="mt-8 text-[13px] text-stone">POWER does not offer thumbnail design.</p>
      </div>

      <Dialog open={svc !== null} onClose={() => setOpen(null)} labelledBy="svc-dialog-title" className="max-w-3xl">
        {svc && (
          <div className="grid gap-0 md:grid-cols-[1fr_1fr]">
            <div className="relative h-64 bg-paper p-8 md:h-auto">
              <svc.Visual active />
            </div>
            <div className="p-8 md:p-10">
              <p className="font-mono text-[12px] text-stone">{svc.n}</p>
              <h3 id="svc-dialog-title" className="mt-3 text-[2rem] font-medium leading-tight tracking-[-0.04em]">
                {svc.title}
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-stone">{svc.body}</p>
              <ul className="mt-6 space-y-2">
                {svc.points.map((p) => (
                  <li key={p} className="flex gap-3 text-[14px]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-crimson" />
                    {p}
                  </li>
                ))}
              </ul>
              <p className="mt-6 rounded-2xl bg-paper p-4 text-[13px] leading-relaxed">
                <span className="font-medium">Included in: </span>
                {svc.includedIn}
              </p>
              <button
                onClick={() => {
                  setOpen(null);
                  setTimeout(() => scrollToHash("#pricing"), 60);
                }}
                className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-medium text-white hover:bg-char"
              >
                See packages <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
