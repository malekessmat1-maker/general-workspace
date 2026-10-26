"use client";
import type { CSSProperties, ReactNode } from "react";
import { Camera, Check, FileText, Film, Mail, MonitorPlay, Music2, Play, Repeat2, Scissors } from "lucide-react";

/*
 * Content-strategy cards: CSS keyframe motion ("st-*" in globals.css), transform/opacity only,
 * sized in em from the card so they read the same on a phone and a desktop.
 * No fabricated client metrics — bars and curves are labelled as illustrative.
 */

const anim = (name: string, dur: number, delay = 0): CSSProperties => ({ animation: `${name} ${dur}s ${delay}s infinite both` });

function Stage({ children, size = "3.6cqmin", min = 6, max = 15, className = "" }: { children: ReactNode; size?: string; min?: number; max?: number; className?: string }) {
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} style={{ containerType: "size" }}>
      {/* the bottom quarter belongs to the card's own title overlay */}
      <div className="absolute inset-x-0 top-0 bottom-[25%]" style={{ fontSize: `clamp(${min}px, ${size}, ${max}px)` }}>
        {children}
      </div>
    </div>
  );
}

const Tag = ({ children, dark = true }: { children: ReactNode; dark?: boolean }) => (
  <span className={`rounded-full px-[0.7em] py-[0.25em] font-mono text-[0.62em] uppercase tracking-[0.16em] ${dark ? "bg-white/10 text-white/70" : "bg-ink/5 text-stone"}`}>{children}</span>
);

/** Trial Reels: three cuts tested on non-followers first; the winner is shared to the main feed. */
export function TrialReels() {
  const D = 7.5;
  const variants = [
    { k: "A", hook: "The 5-month video", w: [0.42, 0.36] },
    { k: "B", hook: "$1.5M per video?", w: [0.86, 0.8], win: true },
    { k: "C", hook: "How we plan ideas", w: [0.58, 0.5] },
  ];
  return (
    <Stage className="bg-[#0d0d10] text-white">
      <div className="absolute inset-x-[7%] top-[17%] flex items-center justify-between">
        <span className="text-[0.95em] font-semibold tracking-tight">Trial Reels</span>
        <Tag>Shown to non-followers first</Tag>
      </div>
      <div className="absolute inset-x-[7%] bottom-[18%] top-[30%] grid grid-cols-3 gap-[5%]">
        {variants.map((v, i) => (
          <div key={v.k} className="relative flex min-w-0 flex-col">
            <div className="relative flex-1 overflow-hidden rounded-[0.8em] bg-[url(/media/real/hook-still.jpg)] bg-cover bg-center ring-1 ring-white/10" style={anim("st-pop", D, i * 0.35)}>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/30" />
              <span className="absolute left-[0.45em] top-[0.45em] grid h-[1.6em] w-[1.6em] place-items-center rounded-full bg-black/60 text-[0.72em] font-black">{v.k}</span>
              <p className="absolute inset-x-[7%] top-[42%] text-center text-[0.72em] font-black uppercase leading-[1.1] [text-shadow:0_1px_0_rgba(0,0,0,0.6)]">{v.hook}</p>
              {v.win && (
                <span className="absolute inset-0 rounded-[0.8em] ring-[0.18em] ring-crimson" style={anim("st-win", D)} />
              )}
              {v.win && (
                <span className="absolute inset-x-[8%] bottom-[6%] flex items-center justify-center gap-[0.3em] rounded-full bg-crimson py-[0.3em] text-[0.58em] font-bold uppercase tracking-[0.08em]" style={anim("st-win", D)}>
                  <Repeat2 className="h-[1.1em] w-[1.1em]" /> Share to feed
                </span>
              )}
            </div>
            <div className="mt-[0.6em] space-y-[0.35em]">
              {["Watch time", "Shares"].map((m, j) => (
                <div key={m}>
                  <div className="flex justify-between text-[0.55em] uppercase tracking-[0.12em] text-white/50"><span>{m}</span></div>
                  <div className="mt-[0.2em] h-[0.32em] overflow-hidden rounded-full bg-white/10">
                    <span className={`block h-full origin-left rounded-full ${v.win ? "bg-crimson" : "bg-white/55"}`} style={{ ...anim("st-bar", D, 0.6 + j * 0.15), width: `${v.w[j] * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="absolute inset-x-[7%] bottom-[6%] text-[0.55em] uppercase tracking-[0.14em] text-white/35">Illustrative test · the winning cut goes to your followers</p>
    </Stage>
  );
}

/** Scripting: hook, beats and CTA written before anything is filmed, with edit notes in the margin. */
export function ScriptDoc() {
  const D = 9;
  const lines = [
    { tag: "HOOK · 0–3s", text: "“I don't go anywhere without a watch.”", note: "Glitch-in open", hi: true },
    { tag: "SETUP", text: "Eight years old, £15, saved up for weeks.", note: "Type 1 · AGE 8" },
    { tag: "TURN", text: "Eighteen — the first Rolex.", note: "Full-screen timeline" },
    { tag: "PAYOFF", text: "50+ watches later, one he'd keep forever.", note: "Product label" },
    { tag: "CTA", text: "Ask what you'd keep for life.", note: "Comment prompt" },
  ];
  return (
    <Stage className="bg-paper text-ink">
      <div className="absolute inset-x-[6%] bottom-[7%] top-[8%] rounded-[1em] bg-white p-[5%] shadow-[0_1.2em_2.4em_-1.4em_rgba(11,11,13,0.35)] ring-1 ring-line">
        <div className="flex items-center gap-[0.5em] border-b border-line pb-[0.6em]">
          <FileText className="h-[1.1em] w-[1.1em] text-crimson" />
          <span className="text-[0.85em] font-semibold tracking-tight">Script · Watch collector, ep. 1</span>
          <span className="ml-auto"><Tag dark={false}>Draft 3</Tag></span>
        </div>
        <div className="mt-[0.7em] space-y-[0.55em]">
          {lines.map((l, i) => (
            <div key={l.tag} className="grid grid-cols-[5.6em_1fr_auto] items-baseline gap-[0.6em]" style={anim("st-type", D, i * 0.45)}>
              <span className={`font-mono text-[0.55em] uppercase tracking-[0.14em] ${l.hi ? "text-crimson" : "text-stone"}`}>{l.tag}</span>
              <span className={`text-[0.74em] leading-snug ${l.hi ? "font-semibold" : ""}`}>{l.text}</span>
              <span className="whitespace-nowrap rounded-[0.4em] bg-mist px-[0.5em] py-[0.15em] text-[0.55em] text-stone">{l.note}</span>
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Repurposing: one long video mapped into every format it can feed. */
export function RepurposeMap() {
  const D = 8;
  const outs = [
    { icon: MonitorPlay, label: "Shorts ×6", x: 78, y: 24 },
    { icon: Music2, label: "TikToks ×6", x: 86, y: 38 },
    { icon: Camera, label: "Reels ×6", x: 86, y: 62 },
    { icon: Film, label: "Trailer", x: 78, y: 84 },
    { icon: Scissors, label: "Clips for X", x: 22, y: 84 },
    { icon: Mail, label: "Newsletter", x: 16, y: 24 },
  ];
  return (
    <Stage className="bg-[#0d0d10] text-white">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {outs.map((o, i) => (
          <line key={i} x1="44" y1="50" x2={o.x} y2={o.y} stroke="rgba(227,23,55,0.7)" strokeWidth="0.35" strokeDasharray="1.4 1.2" style={anim("st-dash", D, i * 0.2)} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="absolute left-[44%] top-1/2 w-[34%] -translate-x-1/2 -translate-y-1/2">
        <div className="relative aspect-video overflow-hidden rounded-[0.7em] bg-[url(/media/real/card-edit-a.jpg)] bg-cover bg-center ring-1 ring-white/20 shadow-[0_0_2.5em_rgba(227,23,55,0.35)]">
          <span className="absolute inset-0 grid place-items-center bg-black/30"><Play className="h-[1.6em] w-[1.6em] fill-white" /></span>
        </div>
        <p className="mt-[0.4em] text-center text-[0.6em] uppercase tracking-[0.14em] text-white/60">1 long-form video</p>
      </div>
      {outs.map((o, i) => {
        const I = o.icon;
        return (
          <span key={o.label} className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-[0.35em] whitespace-nowrap rounded-full bg-white px-[0.7em] py-[0.35em] text-[0.62em] font-semibold text-ink" style={{ left: `${o.x}%`, top: `${o.y}%`, ...anim("st-pop", D, 0.4 + i * 0.2) }}>
            <I className="h-[1.15em] w-[1.15em] text-crimson" /> {o.label}
          </span>
        );
      })}
    </Stage>
  );
}

/** Packaging: titles and thumbnail concepts written together; the strongest pair ships. */
export function TitlePackaging() {
  const D = 7;
  const titles = [
    { t: "How to Grow a Channel From Zero", pick: false },
    { t: "I Studied 1,000 Thumbnails. Here's What Works", pick: false },
    { t: "The Thumbnail Rule Nobody Talks About", pick: true },
  ];
  return (
    <Stage className="bg-paper text-ink">
      <div className="absolute inset-x-[6%] top-[17%] flex items-center justify-between">
        <span className="text-[0.95em] font-semibold tracking-tight">Titles &amp; thumbnails</span>
        <Tag dark={false}>Packaging</Tag>
      </div>
      <div className="absolute inset-x-[6%] bottom-[6%] top-[30%] grid grid-cols-[1.05fr_1fr] gap-[5%]">
        <div className="relative overflow-hidden rounded-[0.8em] bg-[url(/media/real/mg-thumbnail-design.jpg)] bg-cover bg-center ring-1 ring-line" style={anim("st-pop", D, 0.2)}>
          <span className="absolute bottom-[0.5em] left-[0.5em] rounded-md bg-black/60 px-[0.5em] py-[0.2em] font-mono text-[0.55em] text-white">Thumbnail concept</span>
        </div>
        <div className="flex flex-col justify-center gap-[0.55em]">
          {titles.map((x, i) => (
            <div key={x.t} className={`flex items-start gap-[0.5em] rounded-[0.6em] p-[0.55em] text-[0.68em] leading-snug ${x.pick ? "bg-ink text-white" : "bg-white ring-1 ring-line"}`} style={anim(x.pick ? "st-pick" : "st-pop", D, 0.5 + i * 0.3)}>
              <span className={`mt-[0.1em] grid h-[1.4em] w-[1.4em] shrink-0 place-items-center rounded-full ${x.pick ? "bg-crimson" : "bg-mist text-stone"}`}>
                {x.pick ? <Check className="h-[0.9em] w-[0.9em]" /> : <span className="text-[0.8em] font-bold">{i + 1}</span>}
              </span>
              {x.t}
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Retention review: where viewers leave, and the edit fix for each drop. */
export function RetentionReview() {
  const D = 8;
  return (
    <Stage className="bg-[#0d0d10] text-white">
      <div className="absolute inset-x-[7%] top-[17%] flex items-center justify-between">
        <span className="text-[0.95em] font-semibold tracking-tight">Retention review</span>
        <Tag>Every upload, every week</Tag>
      </div>
      <svg className="absolute inset-x-[7%] bottom-[16%] top-[32%] h-[50%] w-[86%]" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        {[25, 50, 75].map((y) => (
          <line key={y} x1="0" x2="200" y1={y} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth="0.6" />
        ))}
        <path d="M0 6 C 10 22, 18 30, 32 33 S 60 40, 78 44 C 84 46, 88 52, 96 50 S 120 46, 140 50 S 175 58, 200 62" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.4" strokeDasharray="3 3" />
        <path d="M0 6 C 10 14, 18 18, 32 20 S 60 24, 78 27 C 84 28, 88 26, 96 26 S 120 28, 140 30 S 175 34, 200 37" fill="none" stroke="#e31737" strokeWidth="2" pathLength={1} strokeDasharray="1" style={anim("st-draw", D)} />
      </svg>
      {[
        { x: 22, y: 46, t: "Hook trimmed to 1.4s" },
        { x: 47, y: 54, t: "B-roll on the slow beat" },
        { x: 74, y: 49, t: "Re-hook + punch-in" },
      ].map((m, i) => (
        <span key={m.t} className="absolute flex -translate-x-1/2 items-center gap-[0.35em] whitespace-nowrap rounded-full bg-white/10 px-[0.6em] py-[0.3em] text-[0.58em] backdrop-blur" style={{ left: `${m.x}%`, top: `${m.y}%`, ...anim("st-pop", D, 0.8 + i * 0.5) }}>
          <span className="h-[0.5em] w-[0.5em] rounded-full bg-crimson" /> {m.t}
        </span>
      ))}
      <div className="absolute inset-x-[7%] bottom-[7%] flex items-center gap-[1.2em] text-[0.55em] uppercase tracking-[0.14em] text-white/45">
        <span className="flex items-center gap-[0.4em]"><span className="h-[0.2em] w-[1.6em] bg-white/30" /> Before</span>
        <span className="flex items-center gap-[0.4em]"><span className="h-[0.2em] w-[1.6em] bg-crimson" /> After fixes</span>
        <span className="ml-auto">Illustrative curve</span>
      </div>
    </Stage>
  );
}
