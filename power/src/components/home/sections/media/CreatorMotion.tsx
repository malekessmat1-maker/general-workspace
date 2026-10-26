"use client";
import type { CSSProperties, ReactNode } from "react";
import { Bell, Play, Star, UserPlus } from "lucide-react";
import { LoopVideo } from "./LoopVideo";

/*
 * Creator motion-graphics demos, animated with CSS keyframes (globals.css, "cm-*"): transform and
 * opacity only, so they stay on the compositor and pause automatically when their section is off-screen.
 * Every piece is sized in `em` from the card's own size, so it reads the same on a phone and a desktop.
 */

const anim = (name: string, dur: number, delay = 0): CSSProperties => ({ animation: `${name} ${dur}s ${delay}s infinite both` });

function Stage({ children, size = "4.2cqmin", min = 7, max = 17, className = "" }: { children: ReactNode; size?: string; min?: number; max?: number; className?: string }) {
  return (
    <div className={`absolute inset-0 overflow-hidden bg-char text-white ${className}`} style={{ containerType: "size" }}>
      <div className="absolute inset-0" style={{ fontSize: `clamp(${min}px, ${size}, ${max}px)` }}>
        {children}
      </div>
    </div>
  );
}

function Backdrop({ src, dim = 0.55 }: { src: string; dim?: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" />
      <div className="absolute inset-0" style={{ background: `rgba(8,8,10,${dim})` }} />
    </>
  );
}

function Avatar({ size = 3 }: { size?: number }) {
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full bg-crimson font-black text-white" style={{ width: `${size}em`, height: `${size}em`, fontSize: "1em" }}>
      <span style={{ fontSize: `${size * 0.48}em`, lineHeight: 1 }}>P</span>
    </span>
  );
}

function Cursor({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className="pointer-events-none absolute h-[1.7em] w-[1.7em] drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" style={style} aria-hidden="true">
      <path d="M4 2.5 19.5 13l-6.6 1.3 3.7 6.9-2.6 1.4-3.7-6.9L5.3 20z" fill="white" stroke="#0b0b0d" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

const SPARKS = [
  [-2.4, -1.6],
  [0, -2.6],
  [2.4, -1.6],
  [2.8, 0.6],
  [-2.8, 0.6],
  [0, 2.2],
];

/** The subscribe moment: cursor clicks, the button flips to "Subscribed", the bell rings, notifications turn on. */
export function SubscribeOverlay({ compact = false }: { compact?: boolean }) {
  const D = 5.6;
  return (
    <Stage size={compact ? "min(7.2cqmin, 4.6cqw)" : "min(5.2cqmin, 4.3cqw)"} min={6} max={20}>
      {!compact && <Backdrop src="/media/real/iman-luxury.jpg" />}
      {compact && <div className="absolute inset-0 rounded-2xl bg-[radial-gradient(120%_120%_at_30%_20%,#26262c,#0b0b0d)]" />}
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative">
          <div className="flex items-center gap-[0.8em] rounded-[1.1em] bg-[#101014]/92 py-[0.75em] pl-[0.75em] pr-[0.9em] shadow-[0_1.2em_2.4em_-1em_rgba(0,0,0,0.8)] ring-1 ring-white/10">
            <Avatar size={2.8} />
            <div className="min-w-0">
              <p className="whitespace-nowrap text-[1.05em] font-semibold leading-tight tracking-tight">Your Channel</p>
              <p className="whitespace-nowrap text-[0.75em] text-white/55">@yourchannel</p>
            </div>
            <div className="relative ml-[0.5em]" style={anim("cm-press", D)}>
              <span className="absolute left-1/2 top-1/2 h-[4em] w-[4em] -translate-x-1/2 -translate-y-1/2">
                <span className="block h-full w-full rounded-full bg-white/50" style={anim("cm-ripple", D)} />
              </span>
              <span className="relative block min-w-[7.6em] rounded-[0.6em] bg-crimson py-[0.6em] text-center text-[0.85em] font-bold" style={anim("cm-btn-a", D)}>
                Subscribe
              </span>
              <span className="absolute inset-0 flex items-center justify-center gap-[0.35em] rounded-[0.6em] bg-white/[0.14] text-[0.85em] font-semibold" style={anim("cm-btn-b", D)}>
                <Bell className="h-[1.05em] w-[1.05em] origin-top" style={anim("cm-bell", D)} /> Subscribed
              </span>
              {SPARKS.map(([dx, dy], i) => (
                <span
                  key={i}
                  className="absolute left-1/2 top-1/2 h-[0.38em] w-[0.38em] rounded-full bg-crimson-soft"
                  style={{ ...anim("cm-spark", D), ["--dx" as string]: `${dx}em`, ["--dy" as string]: `${dy}em` }}
                />
              ))}
              <Cursor style={{ left: "58%", top: "55%", ...anim("cm-cursor", D) }} />
            </div>
          </div>
          <div className="absolute inset-x-0 top-full mt-[0.9em] flex justify-center">
            <span className="flex items-center gap-[0.45em] whitespace-nowrap rounded-full bg-white px-[0.9em] py-[0.45em] text-[0.75em] font-semibold text-ink shadow-lg" style={anim("cm-toast", D)}>
              <Bell className="h-[1.1em] w-[1.1em] text-crimson" /> All notifications on
            </span>
          </div>
        </div>
      </div>
    </Stage>
  );
}

/** YouTube end screen: "watch next", two suggested videos, subscribe avatar — and the click that keeps a viewer on the channel. */
export function EndScreen() {
  const D = 6;
  const tiles = [
    { src: "/media/real/robert-doc.jpg", title: "Real money vs fake money", d: 0.25 },
    { src: "/media/real/card-edit-c.jpg", title: "My watch collecting journey", d: 0.45 },
  ];
  return (
    <Stage size="min(3.6cqmin, 3.1cqw)" min={5}>
      <Backdrop src="/media/real/iman-luxury.jpg" dim={0.62} />
      <div className="absolute inset-0 flex flex-col px-[6%] pb-[20%] pt-[13%]">
        <p className="font-black uppercase leading-none tracking-[-0.02em]" style={{ fontSize: "2.1em", ...anim("cm-rise", D) }}>
          Watch <span className="text-crimson-soft">next</span>
        </p>
        <div className="mt-[6%] grid grid-cols-[1fr_1fr_auto] items-end gap-[4%]">
          {tiles.map((t, i) => (
            <div key={t.src} style={anim("cm-rise", D, t.d)}>
              <div className="relative aspect-video overflow-hidden rounded-[0.6em] ring-1 ring-white/25">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-[2.2em] w-[2.2em] place-items-center rounded-full bg-black/55">
                    <Play className="h-[1em] w-[1em] fill-white" />
                  </span>
                </span>
                <span className="absolute inset-x-0 bottom-0 h-[0.25em] bg-white/25">
                  <span className="block h-full bg-crimson" style={{ width: i === 0 ? "38%" : "64%" }} />
                </span>
                {i === 0 && <span className="absolute inset-0 rounded-[0.6em] ring-[0.18em] ring-white" style={anim("cm-es-hover", D)} />}
                {i === 0 && <Cursor style={{ left: "52%", top: "50%", ...anim("cm-es-cursor", D) }} />}
              </div>
              <p className="mt-[0.45em] truncate text-[0.8em] font-semibold">{t.title}</p>
            </div>
          ))}
          <div className="flex flex-col items-center pb-[1.4em]" style={anim("cm-rise", D, 0.65)}>
            <span className="relative">
              <span className="absolute inset-0 rounded-full ring-2 ring-crimson" style={anim("cm-pulse", 1.6)} />
              <Avatar size={3.6} />
            </span>
            <span className="mt-[0.5em] rounded-[0.4em] bg-crimson px-[0.6em] py-[0.25em] text-[0.7em] font-bold">Subscribe</span>
          </div>
        </div>
      </div>
    </Stage>
  );
}

const ALERTS = [
  { icon: UserPlus, kind: "New follower", name: "@nightowl_gg", delay: 0 },
  { icon: Star, kind: "New subscriber", name: "@pixelqueen", delay: -3.5 },
];

/** Stream overlay pack: follower / sub alerts popping over live gameplay, facecam frame, goal bar. */
export function StreamAlerts({ active = true }: { active?: boolean }) {
  const D = 7;
  return (
    <Stage size="min(5.2cqmin, 4.6cqw)" min={6} max={18}>
      <LoopVideo src="/media/stream-bg.mp4" poster="/media/stream-bg.jpg" active={active} />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.45),rgba(0,0,0,0)_30%,rgba(0,0,0,0)_60%,rgba(0,0,0,0.55))]" />
      {ALERTS.map((a) => (
        <div key={a.kind} className="absolute inset-x-[7%] top-[14%] flex justify-center">
          <div className="relative" style={anim("cm-alert", D, a.delay)}>
            <span className="absolute -inset-[0.6em] rounded-[1.4em] border-2 border-crimson-soft" style={anim("cm-alert-burst", D, a.delay)} />
            <div className="flex items-center gap-[0.7em] rounded-[1em] bg-[#0f0f13]/92 py-[0.7em] pl-[0.7em] pr-[1.1em] shadow-[0_1em_2em_-0.8em_rgba(227,23,55,0.8)] ring-1 ring-crimson/70">
              <span className="grid h-[2.4em] w-[2.4em] shrink-0 place-items-center rounded-[0.7em] bg-crimson">
                <a.icon className="h-[1.3em] w-[1.3em]" />
              </span>
              <span>
                <span className="block font-mono text-[0.62em] uppercase tracking-[0.18em] text-crimson-soft">{a.kind}</span>
                <span className="block whitespace-nowrap text-[1em] font-bold leading-tight">{a.name}</span>
              </span>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute inset-x-[7%] bottom-[46%]">
        <div className="mb-[0.35em] flex items-center justify-between font-mono text-[0.6em] uppercase tracking-[0.18em] text-white/80">
          <span>Sub goal</span>
          <span className="text-crimson-soft">Live</span>
        </div>
        <div className="h-[0.55em] overflow-hidden rounded-full bg-white/20">
          <div className="h-full origin-left rounded-full bg-crimson" style={anim("cm-goal", D)} />
        </div>
      </div>
      <div className="absolute bottom-[18%] right-[7%] w-[50%]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[0.8em] ring-2 ring-crimson">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/facecam.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute left-[0.5em] top-[0.5em] flex items-center gap-[0.3em] rounded-full bg-black/60 px-[0.5em] py-[0.15em] text-[0.6em] font-bold">
            <span className="h-[0.55em] w-[0.55em] animate-[pulse-dot_1.2s_ease-in-out_infinite] rounded-full bg-[#ff3b30]" /> LIVE
          </span>
        </div>
      </div>
    </Stage>
  );
}

const HOOKS = [
  { label: "A", text: ["$1.5 million", "per video"], hi: 0 },
  { label: "B", text: ["5 months", "for one video?"], hi: 0 },
  { label: "C", text: ["How long a video", "really takes"], hi: 1 },
];

/** One clip, three openings — the hooks we write and test for every video. */
export function HookVariants() {
  const D = 6;
  return (
    <Stage size="min(3.9cqmin, 3.2cqw)" min={5} className="bg-[#0d0d10]">
      <div className="absolute inset-0 mx-auto grid max-w-[34em] grid-cols-3 items-stretch gap-[4%] px-[7%] pb-[19%] pt-[13%]">
        {HOOKS.map((h, i) => (
          <div key={h.label} className="relative min-w-0 overflow-hidden rounded-[0.9em] ring-1 ring-white/10" style={anim("cm-hook-pop", D, i * 2 - 6)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/real/hook-still.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute left-[0.5em] top-[0.5em] grid h-[1.6em] w-[1.6em] place-items-center rounded-full bg-black/60 text-[0.75em] font-black">{h.label}</span>
            <div className="absolute inset-x-[5%] top-[50%] text-center text-[0.8em] font-black uppercase leading-[1.15] [text-shadow:0_1px_0_rgba(0,0,0,0.6),0_0_8px_rgba(0,0,0,0.5)]">
              {h.text.map((line, li) => (
                <span key={li} className={`block ${li === h.hi ? "mx-auto w-fit rounded-[0.2em] bg-crimson px-[0.25em]" : ""}`}>
                  {line}
                </span>
              ))}
            </div>
            <span className="absolute inset-0 rounded-[0.9em] ring-[0.2em] ring-crimson" style={anim("cm-hook", D, i * 2 - 6)} />
          </div>
        ))}
      </div>
    </Stage>
  );
}
