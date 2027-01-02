import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, isArabic } from "./fonts";
import { accentOf, arcRound, bare, freeSpot, headFor, heroIndex, IN_FRAMES, kineticKind, matteIndex, mix, OUT_FRAMES, type Head } from "./kinetic";
import type { RenderCaption, RenderSpec, RenderWord } from "./types";

/**
 * One beat of kinetic type (kinetic.ts decides what and where). Every word arrives when it is said, with a blur and
 * a small overshoot, then holds; the beat leaves in OUT_FRAMES. Drawn in the caption's own <Sequence>.
 */
type Ctx = { c: RenderCaption; spec: RenderSpec; t: number; fps: number; w: number; h: number; u: number; head: Head | null; top: number; accent: string; arabic: boolean; hero: number };

const out = Easing.out(Easing.cubic);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SHADOW = "0 2px 14px rgba(0,0,0,0.42), 0 0 2px rgba(0,0,0,0.35)";

/** 0 → 1 as a word arrives. */
const arrive = (x: Ctx, w: RenderWord, frames = IN_FRAMES) => interpolate((x.t - w.start) * x.fps, [0, frames], [0, 1], { ...clamp, easing: out });
/** A small overshoot over four more frames. */
const settle = (x: Ctx, w: RenderWord) => interpolate((x.t - w.start) * x.fps, [0, IN_FRAMES - 2, IN_FRAMES + 4], [0.72, 1.05, 1], clamp);

/** Roughly how wide a word sets, in ems. */
const ems = (s: string, per: number) => Math.max(1, [...s].reduce((n, ch) => n + (/[ilj.,'!|]/i.test(ch) && ch !== "L" && ch !== "J" ? 0.55 : /[mw]/i.test(ch) ? 1.42 : 1), 0)) * per;

const gradient = (accent: string) => `linear-gradient(180deg, ${mix(accent, "#FF5A00", 0.22)} 0%, ${accent} 42%, ${mix(accent, "#FFF36B", 0.62)} 100%)`;

function HeroText({ text, size, stretch, accent, arabic, style }: { text: string; size: number; stretch: number; accent: string; arabic: boolean; style?: CSSProperties }) {
  return (
    <div style={{
      fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: arabic ? 1.35 : 1.16, letterSpacing: arabic ? "normal" : "-0.035em",
      whiteSpace: "nowrap", textTransform: "uppercase", backgroundImage: gradient(accent), WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      transform: `scaleY(${stretch})`, filter: `drop-shadow(0 ${size * 0.02}px ${size * 0.05}px rgba(0,0,0,0.35))`, padding: `0 ${size * 0.05}px`, ...style,
    }}>{text}</div>
  );
}

/** The big word behind the speaker, the rest small and spread above it. */
function Behind(x: Ctx) {
  const { c, w, h, u, head, hero, arabic } = x;
  const word = c.words[hero];
  const text = bare(word.text);
  const long = ems(text, arabic ? 0.62 : 0.43);
  const land = w > h;
  const size = Math.min((w * (land ? 0.62 : 0.94)) / long, h * (land ? 0.5 : 0.26), u * 0.62);
  // The top of the hair at its highest during the beat; about a third of every letter may go behind it, no more.
  const hair = head ? Math.max(h * 0.08, (x.top - head.h * 0.22) * h) : h * 0.34;
  const smallSize = Math.max(u * 0.044, Math.min(u * 0.062, size * 0.2));
  const lead = h * 0.03 + smallSize * 1.6;
  const stretch = arabic ? 1 : Math.min(1.7, Math.max(0.95, Math.min((h * (land ? 0.42 : 0.24)) / size, (hair - lead) / 0.62 / (size * 0.78))));
  const tall = size * 0.78 * stretch;
  const wide = long * size;
  const cx = Math.min(w - wide / 2 - w * 0.03, Math.max(wide / 2 + w * 0.03, (head?.cx ?? 0.5) * w));
  const small = c.words.filter((_, i) => i !== hero);
  const top = Math.max(lead, Math.min(hair - tall * 0.62, h * 0.62));
  const k = arrive(x, word);
  const matte = matteIndex(x.spec, x.t);
  const mask = matte >= 0 ? `url(${staticFile(`depth/m-${matte}.png`)})` : undefined;
  const row = Math.min(w * 0.94, Math.max(wide, small.reduce((n, s) => n + ems(s.text, 0.62) * smallSize, 0)));
  const big = (
    <div style={{ position: "absolute", left: cx, top: top + tall / 2, transform: `translate(-50%, -50%) scale(${settle(x, word)})`, opacity: k, filter: k < 1 ? `blur(${(1 - k) * u * 0.02}px)` : undefined }}>
      <HeroText text={text} size={size} stretch={stretch} accent={x.accent} arabic={arabic} />
    </div>
  );
  return (
    <>
      {mask ? <AbsoluteFill style={{ maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}>{big}</AbsoluteFill> : big}
      <div style={{ position: "absolute", left: Math.max(w * 0.03, Math.min(w * 0.97 - row, cx - row / 2)), width: row, top: top - smallSize * 1.55, display: "flex", flexWrap: "wrap-reverse", justifyContent: small.length > 1 ? "space-between" : "center", gap: smallSize * 0.3, direction: arabic ? "rtl" : "ltr" }}>
        {small.map((s, i) => <Small key={i} x={x} word={s} size={smallSize} />)}
      </div>
    </>
  );
}

function Small({ x, word, size, style }: { x: Ctx; word: RenderWord; size: number; style?: CSSProperties }) {
  const k = arrive(x, word, 5);
  return <span style={{ fontFamily: x.arabic ? fonts.arabic : fonts.inter, fontWeight: 600, fontSize: size, letterSpacing: x.arabic ? "normal" : "-0.05em", lineHeight: 1, color: "#FFFFFF", textShadow: SHADOW, opacity: k, whiteSpace: "nowrap", ...style }}>{word.text}</span>;
}

/** Words set along a path, each arriving when it is said; the hero (and what leads to it) in the accent colour. */
function OnPath({ x, d, size, weight, anchor, children }: { x: Ctx; d: string; size: number; weight: number; anchor: "middle" | "start"; children?: ReactNode }) {
  const id = `k${x.c.beat ?? 0}`;
  return (
    <svg width={x.w} height={x.h} style={{ position: "absolute", inset: 0, overflow: "visible", filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.5))" }}>
      <defs><path id={id} d={d} /></defs>
      {children}
      <text fontFamily={fonts.inter} fontWeight={weight} fontSize={size} letterSpacing={-size * 0.045} textAnchor={anchor}>
        <textPath href={`#${id}`} startOffset={anchor === "middle" ? "50%" : "2%"}>
          {x.c.words.map((w, i) => <tspan key={i} fill={i === x.hero ? x.accent : "#FFFFFF"} opacity={arrive(x, w)}>{w.text}{i < x.c.words.length - 1 ? " " : ""}</tspan>)}
        </textPath>
      </text>
    </svg>
  );
}

function Arc(x: Ctx) {
  const { head, w, h, u, c } = x;
  if (!head) return null;
  const cx = head.cx * w, cy = (head.cy - head.h * 0.12) * h;
  const { r } = arcRound(head, w, h);
  const span = Math.PI * r * 0.9;
  const size = Math.min(u * 0.105, Math.max(u * 0.05, span / ems(c.text, 0.56)));
  // Clockwise from the left ear over the top to the right one.
  return <OnPath x={x} d={`M ${cx - r} ${cy + r * 0.25} A ${r} ${r} 0 1 1 ${cx + r} ${cy + r * 0.25}`} size={size} weight={600} anchor="middle" />;
}

function Swoosh(x: Ctx) {
  const { w, h, u, c, head } = x;
  const up = (c.beat ?? 0) % 2 === 0;
  const chin = head ? (head.cy + head.h * 0.95) * h : h * 0.55;
  const floor = h * (1 - x.spec.safe.bottom);
  const y = Math.min(floor - u * 0.16, Math.max(chin + u * 0.06, h * 0.55));
  const [a, b] = up ? [y + u * 0.2, y - u * 0.1] : [y - u * 0.04, y + u * 0.14];
  const d = `M ${w * 0.05} ${a} C ${w * 0.32} ${a + u * (up ? 0.02 : 0.2)}, ${w * 0.6} ${b + u * (up ? 0.24 : 0.14)}, ${w * 0.97} ${b}`;
  const size = Math.min(u * 0.125, (w * 0.86) / ems(c.text, 0.55));
  const k = interpolate((x.t - c.start) * x.fps, [0, 14], [1, 0], { ...clamp, easing: out });
  return (
    <OnPath x={x} d={d} size={size} weight={800} anchor="start">
      <path d={d} transform={`translate(0 ${size * 0.34})`} fill="none" stroke={x.accent} strokeWidth={size * 0.12} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={k} />
    </OnPath>
  );
}

/** Lines of a few words, tight and overlapping, each a step along; the last one the biggest. */
function Stack(x: Ctx) {
  const { c, w, h, u, head, arabic } = x;
  const spot = freeSpot(x.spec, head, c.beat ?? 0);
  const room = (spot.x1 - spot.x0) * w;
  const lines: RenderWord[][] = [];
  for (const word of c.words) {
    const last = lines.at(-1);
    if (last && (last.map((q) => q.text).join(" ") + word.text).length <= 8) last.push(word); else lines.push([word]);
  }
  const shown = lines.slice(-5);
  const longest = Math.max(...shown.map((l) => ems(l.map((q) => q.text).join(" "), 0.58)));
  const base = Math.min(u * 0.17, (room * 0.92) / (longest + 0.35 * (shown.length - 1)), (h * 0.42) / shown.length);
  return (
    <div style={{ position: "absolute", left: spot.x0 * w, width: room, top: spot.y * h, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: spot.align === "right" ? "flex-end" : spot.align === "center" ? "center" : "flex-start", direction: arabic ? "rtl" : "ltr" }}>
      {shown.map((l, i) => (
        <div key={i} style={{ display: "flex", gap: base * 0.2, marginTop: i ? -base * 0.13 : 0, transform: `translateX(${(spot.align === "right" ? -1 : 1) * (spot.align === "center" ? (i - (shown.length - 1) / 2) * base * 0.28 : (spot.align === "right" ? shown.length - 1 - i : i) * base * 0.3)}px)` }}>
          {l.map((word, j) => {
            const k = arrive(x, word);
            const isHero = c.words[x.hero] === word;
            return <span key={j} style={{ fontFamily: arabic ? fonts.arabic : fonts.inter, fontWeight: 800, fontSize: base, lineHeight: arabic ? 1.3 : 1, letterSpacing: arabic ? "normal" : "-0.065em", color: isHero ? x.accent : "#FFFFFF", textShadow: SHADOW, opacity: k, filter: k < 1 ? `blur(${(1 - k) * base * 0.16}px)` : undefined, transform: `translateX(${(1 - k) * base * 0.9}px) scale(${settle(x, word)})`, whiteSpace: "nowrap" }}>{word.text}</span>;
          })}
        </div>
      ))}
    </div>
  );
}

/** Condensed words over a tilted block of the accent colour that holds the hero. */
function Box(x: Ctx) {
  const { c, w, h, u, head, hero, arabic } = x;
  const spot = freeSpot(x.spec, head, c.beat ?? 0);
  const room = (spot.x1 - spot.x0) * w;
  const text = bare(c.words[hero].text);
  const before = c.words.slice(0, hero), after = c.words.slice(hero + 1);
  const font = arabic ? fonts.arabic : fonts.anton;
  const per = arabic ? 0.62 : 0.45;
  const longest = Math.max(ems(text, per) * 1.05 + 0.7, ...[before, after].map((l) => ems(l.map((q) => q.text).join(" "), per)));
  const size = Math.min(u * 0.17, (room * 0.94) / longest, h * 0.15);
  const k = settle(x, c.words[hero]);
  const line = (l: RenderWord[], key: string) => l.length ? (
    <div key={key} style={{ display: "flex", gap: size * 0.2 }}>
      {l.map((word, i) => { const a = arrive(x, word); return <span key={i} style={{ fontFamily: font, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 1.12, letterSpacing: arabic ? "normal" : "-0.03em", color: "#FFFFFF", textShadow: SHADOW, opacity: a, transform: `translateY(${(1 - a) * size * 0.5}px)`, whiteSpace: "nowrap" }}>{word.text}</span>; })}
    </div>
  ) : null;
  return (
    <div style={{ position: "absolute", left: spot.x0 * w, width: room, top: spot.y * h, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: spot.align === "right" ? "flex-end" : spot.align === "center" ? "center" : "flex-start", direction: arabic ? "rtl" : "ltr" }}>
      {line(before, "b")}
      <div style={{ background: x.accent, padding: `${size * 0.14}px ${size * 0.34}px`, opacity: arrive(x, c.words[hero], 4), transform: `rotate(${(c.beat ?? 0) % 2 ? 3 : -3}deg) scale(${k})`, boxShadow: `0 0 ${size * 0.5}px ${x.accent}88, 0 ${size * 0.08}px ${size * 0.2}px rgba(0,0,0,0.35)`, margin: `${size * 0.05}px 0` }}>
        <span style={{ fontFamily: font, fontWeight: arabic ? 800 : 400, fontSize: size * 1.05, lineHeight: 1.12, letterSpacing: arabic ? "normal" : "-0.03em", color: ink(x.accent), whiteSpace: "nowrap" }}>{text}</span>
      </div>
      {line(after, "a")}
    </div>
  );
}
/** Dark or white words on the accent, whichever reads. */
const ink = (c: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#141210" : "#FFFFFF"; };

/** Small words stepping down beside the head, then the hero in the big condensed face. */
function Ladder(x: Ctx) {
  const { c, w, h, u, head, hero, arabic } = x;
  const spot = freeSpot(x.spec, head, c.beat ?? 0);
  const room = (spot.x1 - spot.x0) * w;
  const small = u * 0.066;
  const text = bare(c.words[hero].text);
  const size = Math.min((room * 0.95) / ems(text, arabic ? 0.62 : 0.45), u * 0.27, h * 0.2);
  const row = (words: RenderWord[], from: number) => words.map((word, i) => <Small key={`${from}${i}`} x={x} word={word} size={small} style={{ marginLeft: spot.align === "right" || spot.align === "center" ? 0 : (i % 4) * small * 0.6, marginRight: spot.align === "right" ? (i % 4) * small * 0.6 : 0, lineHeight: 0.98 }} />);
  const k = arrive(x, c.words[hero]);
  return (
    <div style={{ position: "absolute", left: spot.x0 * w, width: room, top: spot.y * h, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: spot.align === "right" ? "flex-end" : spot.align === "center" ? "center" : "flex-start", direction: arabic ? "rtl" : "ltr" }}>
      {row(c.words.slice(0, hero), 0)}
      <div style={{ opacity: k, transform: `scale(${settle(x, c.words[hero])})`, transformOrigin: spot.align, filter: k < 1 ? `blur(${(1 - k) * u * 0.016}px)` : undefined }}>
        <HeroText text={text} size={size} stretch={1} accent={x.accent} arabic={arabic} />
      </div>
      {row(c.words.slice(hero + 1), 100)}
    </div>
  );
}

const LOOKS = { behind: Behind, arc: Arc, stack: Stack, swoosh: Swoosh, box: Box, ladder: Ladder };

export function KineticView({ caption, spec }: { caption: RenderCaption; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!caption.words.length) return null;
  const f0 = Math.round(caption.start * fps);
  const last = Math.max(1, Math.round(caption.end * fps) - f0);
  const x: Ctx = {
    c: caption, spec, t: (f0 + frame) / fps, fps, w: width, h: height, u: Math.min(width, height), ...(({ head, top }) => ({ head, top }))(headFor(spec, caption.start, caption.end)),
    accent: accentOf(caption), arabic: isArabic(caption.text, spec.language), hero: heroIndex(caption.words),
  };
  const Look = LOOKS[kineticKind(caption, spec)];
  return <AbsoluteFill style={{ opacity: interpolate(frame, [last - OUT_FRAMES, last], [1, 0], clamp) }}><Look {...x} /></AbsoluteFill>;
}
