import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, OffthreadVideo, spring } from "remotion";
import { fonts } from "./fonts";
import { Center, Check, type Ctx, fitSize, Glass, hexA, inOut, lin, logoBox, logoIsWordmark, logoSrc, Mark, nameFamily, outCubic, outExpo, Sub, titleBlock, Words, wrapLines } from "./LaunchKit";
import { Dashboard } from "./LaunchScenes";

/**
 * The templates behind the launch styles: kinetic reel, keynote, the three-second hook, brand film and making-of,
 * plus the lockup endings. Shot shapes follow the HyperFrames blueprints (kinetic-type-beats, logo-assemble-lockup,
 * grid-card-assemble, device-surface-showcase, prompt-type-submit-generate, titlecard-reveal; Apache-2.0, see
 * NOTICE-launch.md), re-implemented for Remotion. Nothing here is a third party's brand or UI.
 */

const springy = (x: Ctx, delay: number, cfg = { damping: 13, stiffness: 200, mass: 0.6 }) => spring({ frame: x.frame - delay, fps: x.fps, config: cfg });

/** What a device, slab or panel shows: the brand's video, its screenshot, or a made-up dashboard in its colours. */
function Screen({ x, width, height, raw = false, style }: { x: Ctx; width: number; height: number; raw?: boolean; style?: CSSProperties }) {
  const grade: CSSProperties = raw ? { filter: "grayscale(0.85) contrast(0.85) brightness(0.9)" } : {};
  if (x.scene.video) {
    return <OffthreadVideo src={x.scene.video} muted style={{ width, height, objectFit: "cover", display: "block", ...grade, ...style }} />;
  }
  if (x.scene.image) return <Img src={x.scene.image} style={{ width, height, objectFit: "cover", display: "block", ...grade, ...style }} />;
  return (
    <div style={{ width, height, ...grade, ...style }}>
      <Dashboard x={x} f={x.frame} width={width} height={height} />
    </div>
  );
}

// ── kinetic reel ──────────────────────────────────────────────────────────────

/** Three stacked words slam in; the middle one inside an expanding accent box, "!" marks spring out at the corners. */
export function WordSlam(x: Ctx) {
  const words = (x.scene.items?.length ? x.scene.items : (x.scene.title ?? "").split(/\s+/)).slice(0, 3).map((w) => w.toUpperCase());
  const size = fitSize(words, x.w * 0.8, x.u * (x.vertical ? 24 : 19), x.ratio);
  const slam = lin(x.frame, 0, 5, 1.55, 1, outExpo);
  const rgb = x.frame < 3;
  const rumble = x.pulse * x.u * 0.35;
  const box = lin(x.frame, 3, 11, 0, 1, outExpo);
  const word = (wd: string, i: number, color: string, shift = 0) => (
    <div key={`${i}-${color}`} style={{ position: "relative", fontFamily: x.family, fontSize: size, lineHeight: 0.92, color, letterSpacing: "-0.01em", transform: `translateX(${shift}px)` }}>
      {i === 1 ? (
        <>
          <div style={{ position: "absolute", inset: `-${size * 0.04}px -${size * 0.12}px`, background: x.c.accent, transform: `scaleX(${box})`, transformOrigin: "50% 50%" }} />
          <span style={{ position: "relative", color: box > 0.5 ? (x.c.bg === x.c.accent ? x.c.fg : "#FFFFFF") : color }}>{wd}</span>
        </>
      ) : (
        wd
      )}
    </div>
  );
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `scale(${slam}) translate(${Math.sin(x.frame * 2.1) * rumble}px, ${Math.cos(x.frame * 1.7) * rumble}px)` }}>
      {rgb ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", mixBlendMode: "multiply", opacity: 0.8, transform: `translateX(${x.u * 1.2}px)` }}>
          {words.map((w, i) => word(w, i, x.c.accent2))}
        </AbsoluteFill>
      ) : null}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>{words.map((w, i) => word(w, i, x.c.fg))}</div>
      {[[0.1, 0.12, -18], [0.86, 0.14, 14], [0.12, 0.84, 10], [0.84, 0.82, -12]].map(([px, py, rot], i) => {
        const s = springy(x, 6 + i * 2, { damping: 8, stiffness: 260, mass: 0.5 });
        return (
          <div key={i} style={{ position: "absolute", left: `${px * 100}%`, top: `${py * 100}%`, transform: `translate(-50%,-50%) scale(${s}) rotate(${rot}deg)`,
            fontFamily: fonts.archivo, fontSize: x.u * (x.vertical ? 10 : 8), color: x.c.accent, letterSpacing: "0.12em" }}>
            !!!
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** "OKAY." in ultra-wide tracking with a heartbeat period, a typed mono status line, drifting bokeh. */
export function HudStatus(x: Ctx) {
  const title = (x.scene.title ?? "Okay.").toUpperCase();
  const dot = title.endsWith(".");
  const body = dot ? title.slice(0, -1) : title;
  const track = lin(x.frame, 0, x.len, 0.18, 0.42, outCubic);
  const size = fitSize([body], x.w * 0.62, x.u * (x.vertical ? 15 : 12), 0.62 + track);
  const status = x.scene.subtitle ?? "";
  const typed = status.slice(0, Math.floor(lin(x.frame, 8, 8 + status.length * 0.9, 0, status.length)));
  const heart = 1 + 0.35 * x.pulse;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${hexA(x.c.accent, 0.22 + 0.18 * x.pulse)} 0%, transparent 55%)` }} />
      {Array.from({ length: 14 }, (_, i) => {
        const seed = (i * 97) % 100;
        const z = ((x.frame * 0.8 + seed * 3) % 120) / 120;
        return <div key={i} style={{ position: "absolute", left: `${(seed * 7) % 100}%`, top: `${(seed * 13) % 100}%`, width: x.u * (1 + 5 * z), height: x.u * (1 + 5 * z), borderRadius: "50%",
          background: hexA(i % 3 ? x.c.accent : x.c.fg, 0.12 * (1 - z)), transform: "translate(-50%,-50%)" }} />;
      })}
      <Center gap={x.u * 3}>
        <div style={{ fontFamily: x.family, fontSize: size, color: x.c.fg, letterSpacing: `${track}em`, lineHeight: 1, textShadow: `0 0 ${Math.min(size * 0.2, x.u * 4)}px ${hexA(x.c.accent, 0.6)}`, opacity: lin(x.frame, 0, 4, 0, 1) }}>
          {body}
          {dot ? <span style={{ color: x.c.accent, display: "inline-block", transform: `scale(${heart})` }}>.</span> : null}
        </div>
        {status ? <div style={{ fontFamily: fonts.mono, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.2 : 2.4), color: x.c.accent, letterSpacing: "0.06em" }}>{typed}<span style={{ opacity: Math.floor(x.frame / 6) % 2 }}>_</span></div> : null}
      </Center>
    </AbsoluteFill>
  );
}

/** A receding wireframe floor and ceiling; the line split across depth planes the camera dollies through; UI chips float by. */
export function GridTunnel(x: Ctx) {
  const words = (x.scene.title ?? "").toUpperCase().split(/\s+/).filter(Boolean).slice(0, 5);
  const travel = lin(x.frame, 0, x.len, 0, 1, inOut);
  const cell = x.u * 9;
  const plane = (top: boolean): CSSProperties => ({
    position: "absolute", left: "-50%", width: "200%", height: "60%", [top ? "top" : "bottom"]: "-8%",
    backgroundImage: `linear-gradient(${hexA(x.c.accent, 0.5)} 1.5px, transparent 1.5px), linear-gradient(90deg, ${hexA(x.c.accent, 0.5)} 1.5px, transparent 1.5px)`,
    backgroundSize: `${cell}px ${cell}px`, backgroundPosition: `0 ${(x.frame * x.u * 1.4) % cell}px`,
    transform: `perspective(${x.u * 40}px) rotateX(${top ? -72 : 72}deg)`, transformOrigin: top ? "50% 0%" : "50% 100%",
    maskImage: `linear-gradient(${top ? "180deg" : "0deg"}, black 10%, transparent 90%)`, WebkitMaskImage: `linear-gradient(${top ? "180deg" : "0deg"}, black 10%, transparent 90%)`,
  });
  const chips = (x.scene.items ?? []).slice(0, 4);
  const size = fitSize(words, x.w * 0.8, x.u * (x.vertical ? 22 : 16), x.ratio);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={plane(true)} />
      <div style={plane(false)} />
      <AbsoluteFill style={{ perspective: x.u * 60, alignItems: "center", justifyContent: "center" }}>
        {words.map((wd, i) => {
          // One word at a time flies out of the tunnel's depth, passes the camera, and hands over to the next.
          const per = x.len / Math.max(1, words.length);
          const q = (x.frame - i * per) / per;
          if (q < -0.7 || q > 1.15) return null;
          const z = -x.u * 160 + (q + 0.7) / 1.85 * x.u * 200;
          const last = i === words.length - 1;
          // Each word has the screen to itself: it fades in late and is gone before the next one is legible.
          const o = last ? lin(q, -0.35, 0, 0, 1) : lin(q, -0.35, 0, 0, 1) * lin(q, 0.6, 0.85, 1, 0);
          return (
            <div key={i} style={{ position: "absolute", fontFamily: x.family, fontSize: size, color: last ? x.c.accent : x.c.fg, whiteSpace: "nowrap",
              transform: `translate3d(0, 0, ${last ? Math.min(z, 0) : z}px)`, opacity: o, textShadow: `0 0 ${Math.min(size * 0.15, x.u * 3)}px ${hexA(last ? x.c.accent : x.c.fg, 0.35)}` }}>
              {wd}
            </div>
          );
        })}
      </AbsoluteFill>
      {chips.map((chip, i) => {
        const s = springy(x, 4 + i * 5, { damping: 15, stiffness: 180, mass: 0.7 });
        const side = i % 2 ? "right" : "left";
        const top = [16, 22, 74, 70][i];
        return (
          <div key={i} style={{ position: "absolute", [side]: "6%", top: `${top}%`, opacity: Math.min(1, s * 1.5), transform: `scale(${0.8 + 0.2 * s}) translateY(${Math.sin((x.frame + i * 20) / 18) * x.u * 0.6}px)`,
            display: "flex", alignItems: "center", gap: x.u, padding: `${x.u * 0.9}px ${x.u * 1.6}px`, border: `1px solid ${hexA(x.c.fg, 0.3)}`, background: hexA(x.c.bg, 0.75),
            fontFamily: fonts.mono, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.2 : 2.2), color: x.c.fg, whiteSpace: "nowrap" }}>
            <span style={{ width: x.u * 1.2, height: x.u * 1.2, background: x.c.accent, transform: "rotate(45deg)", display: "inline-block" }} />
            {chip}
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** Rapid-fire keywords: each its own flash of dark/light background, snapping in on the beat with a mono caption. */
export function StrobeWords(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 8);
  const per = Math.max(3, Math.floor(x.len / Math.max(1, items.length)));
  const i = Math.min(items.length - 1, Math.floor(x.frame / per));
  const local = x.frame - i * per;
  const light = i % 2 === 1;
  const fg = light ? "#0A0A0C" : x.c.fg;
  const bg = light ? "#F4F4F6" : x.c.bg;
  const word = (items[i] ?? "").toUpperCase();
  const size = fitSize([word], x.w * 0.86, x.u * (x.vertical ? 18 : 15), x.ratio);
  const snap = lin(local, 0, 3, 1.3, 1, outExpo);
  return (
    <AbsoluteFill style={{ backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: x.family, fontSize: size, color: fg, lineHeight: 1, transform: `scale(${snap})` }}>{word}</div>
      <div style={{ position: "absolute", bottom: x.h * (x.vertical ? 0.2 : 0.14), fontFamily: fonts.mono, fontWeight: 700, fontSize: x.u * (x.vertical ? 2.6 : 2), color: x.c.accent, letterSpacing: "0.1em" }}>
        {`[${String(i + 1).padStart(2, "0")}/${String(items.length).padStart(2, "0")}]`}
      </div>
    </AbsoluteFill>
  );
}

/** A fixed line where one slot hard-cuts through a list ("Made for creators / streamers / brands"). */
export function TokenSwap(x: Ctx) {
  const line = x.scene.title ?? "Made for {}";
  const [pre, post] = line.includes("{}") ? line.split("{}") : [`${line} `, ""];
  const items = x.scene.items?.length ? x.scene.items : ["you"];
  const per = Math.max(4, Math.floor((x.len * 0.85) / items.length));
  const i = Math.min(items.length - 1, Math.floor(x.frame / per));
  const token = items[i];
  const longest = Math.max(...items.map((t) => t.length));
  const size = x.vertical ? fitSize([pre.trim(), "M".repeat(Math.ceil(longest * 0.8))], x.w * 0.86, x.u * 14, 0.62) : fitSize([`${pre}${"M".repeat(Math.ceil(longest * 0.8))}${post}`], x.w * 0.9, x.u * 9, 0.6);
  const pop = lin(x.frame - i * per, 0, 4, 1.15, 1, outExpo);
  return (
    <Center gap={x.u * 2}>
      <div style={{ display: "flex", flexDirection: x.vertical ? "column" : "row", alignItems: "center", gap: x.vertical ? x.u : 0, fontFamily: fonts.inter, fontWeight: 800, fontSize: size, color: x.c.fg, letterSpacing: "-0.03em", whiteSpace: "pre" }}>
        <span style={{ opacity: lin(x.frame, 0, 6, 0, 1) }}>{pre.trimEnd()}{x.vertical ? "" : " "}</span>
        <span style={{ display: "inline-block", padding: `0 ${size * 0.18}px`, background: x.c.accent, color: "#FFFFFF", borderRadius: size * 0.14, transform: `scale(${pop})` }}>{token}</span>
        {post ? <span>{post}</span> : null}
      </div>
      <Sub x={x} text={x.scene.subtitle} delay={10} />
    </Center>
  );
}

// ── keynote ───────────────────────────────────────────────────────────────────

/** A dark stage: a spotlight cone, a giant screen with the brand's mark, a small "KEYNOTE · LIVE" caption. */
export function KeynoteStage(x: Ctx) {
  const on = lin(x.frame, 0, 18, 0, 1, inOut);
  const push = 1 + 0.08 * lin(x.frame, 0, x.len, 0, 1, inOut);
  const SW = x.vertical ? x.w * 0.86 : x.w * 0.56;
  const SH = SW * 0.5625;
  return (
    <AbsoluteFill style={{ backgroundColor: "#050507", transform: `scale(${push})` }}>
      <div style={{ position: "absolute", left: "50%", top: 0, width: x.w * 0.7, height: "100%", transform: "translateX(-50%)", opacity: on * 0.9,
        background: `linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0.02) 80%)`, clipPath: "polygon(44% 0, 56% 0, 100% 100%, 0 100%)" }} />
      <div style={{ position: "absolute", left: "50%", bottom: x.h * 0.1, width: x.w * 0.6, height: x.h * 0.12, transform: "translateX(-50%)", borderRadius: "50%",
        background: "radial-gradient(ellipse at center, rgba(255,255,255,0.14), transparent 70%)", opacity: on }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: x.u * 3 }}>
        <div style={{ width: SW, height: SH, borderRadius: x.u * 1.2, background: "#0B0B10", border: `1px solid ${hexA("#FFFFFF", 0.08)}`, display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: `0 0 ${x.u * 12}px ${hexA(x.c.accent, 0.15 * on)}`, opacity: 0.3 + 0.7 * on }}>
          <div style={{ display: "flex", alignItems: "center", gap: x.u * 2 }}>
            <Mark x={x} size={SH * 0.32} build={lin(x.frame, 10, 26, 0, 1, outCubic)} />
            {logoIsWordmark(x) ? null : <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: SH * 0.14, color: "#F5F5F7", opacity: lin(x.frame, 16, 26, 0, 1), letterSpacing: "-0.02em" }}>{x.spec.brand.name}</div>}
          </div>
        </div>
        {x.scene.title ? <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 4.4 : 3.4), color: "#F5F5F7", opacity: lin(x.frame, 20, 30, 0, 1) }}>{x.scene.title}</div> : null}
      </AbsoluteFill>
      <div style={{ position: "absolute", left: x.w * 0.05, bottom: x.h * 0.06, display: "flex", alignItems: "center", gap: x.u, fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 2.4 : 1.8),
        color: "#B9BAC4", letterSpacing: "0.18em", opacity: on }}>
        <span style={{ width: x.u * 1.1, height: x.u * 1.1, borderRadius: "50%", background: x.c.accent, opacity: 0.6 + 0.4 * x.pulse }} />
        {(x.scene.subtitle ?? "KEYNOTE · LIVE").toUpperCase()}
      </div>
    </AbsoluteFill>
  );
}

/** The product hero: a floating slab of glass, slowly turning, with a reflection, and the wordmark with a pill. */
export function GlassSlab(x: Ctx) {
  const W = x.vertical ? x.w * 0.78 : x.w * 0.5;
  const H = W * (x.vertical ? 1.25 : 0.6);
  const s = springy(x, 0, { damping: 20, stiffness: 90, mass: 1 });
  const turn = Math.sin(x.frame / 50) * 9 + (1 - s) * 40;
  const pill = x.scene.items?.[0];
  const slab = (
    <div style={{ position: "relative", width: W, height: H, borderRadius: W * 0.05, padding: W * 0.018, background: `linear-gradient(140deg, rgba(255,255,255,0.35), rgba(255,255,255,0.04) 40%, rgba(255,255,255,0.18))`,
      boxShadow: `0 ${x.u * 5}px ${x.u * 14}px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.25)` }}>
      <div style={{ width: "100%", height: "100%", borderRadius: W * 0.035, overflow: "hidden", position: "relative" }}>
        <Screen x={x} width={W * 0.964} height={H - W * 0.036} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${115 + Math.sin(x.frame / 40) * 20}deg, transparent 35%, rgba(255,255,255,0.18) 45%, transparent 55%)` }} />
        <div style={{ position: "absolute", right: W * 0.04, bottom: W * 0.04, width: W * 0.035, height: W * 0.035, borderRadius: "50%", background: x.c.accent, boxShadow: `0 0 ${W * 0.03}px ${x.c.accent}` }} />
      </div>
    </div>
  );
  const name = x.scene.title ?? x.spec.brand.name;
  const nameSize = fitSize([name + (pill ? "   " + pill : "")], x.w * 0.8, x.u * (x.vertical ? 9 : 7), 0.6);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: x.u * 4 }}>
      <div style={{ position: "absolute", width: W * 1.6, height: W * 1.6, borderRadius: "50%", background: `radial-gradient(circle, ${hexA(x.c.accent, 0.18)}, transparent 60%)` }} />
      <div style={{ transform: `perspective(1800px) rotateY(${turn}deg) rotateX(6deg) translateY(${(1 - s) * x.u * 20}px)`, opacity: Math.min(1, s * 1.6), position: "relative" }}>
        {slab}
        <div style={{ position: "absolute", top: H + x.u, left: 0, transform: "scaleY(-1)", opacity: 0.18, maskImage: "linear-gradient(0deg, black, transparent 40%)", WebkitMaskImage: "linear-gradient(0deg, black, transparent 40%)" }}>{slab}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: nameSize * 0.3, opacity: lin(x.frame, 14, 26, 0, 1), transform: `translateY(${lin(x.frame, 14, 26, x.u * 3, 0, outCubic)}px)` }}>
        <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: nameSize, color: x.c.fg, letterSpacing: "-0.035em" }}>{name}</div>
        {pill ? <div style={{ padding: `${nameSize * 0.06}px ${nameSize * 0.22}px`, borderRadius: nameSize * 0.3, border: `2px solid ${x.c.fg}`, fontFamily: fonts.inter, fontWeight: 800, fontSize: nameSize * 0.36, color: x.c.fg, letterSpacing: "0.08em" }}>{pill.toUpperCase()}</div> : null}
      </div>
    </AbsoluteFill>
  );
}

/** A full-screen keynote statement: big clean sans, each word passing from grey to white as it lands. */
export function Statement(x: Ctx) {
  const text = x.scene.title ?? "";
  const lines = wrapLines(text, x.vertical ? 16 : 26);
  const size = fitSize(lines, x.w * 0.86, x.u * (x.vertical ? 9 : 7.2), 0.56);
  const words = text.split(/\s+/).filter(Boolean);
  const per = Math.max(1.5, Math.min(5, (x.len * 0.45) / Math.max(1, words.length)));
  let k = 0;
  return (
    <Center gap={x.u * 3}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.1 }}>
        {lines.map((line, li) => (
          <div key={li} style={{ display: "flex", gap: size * 0.26, justifyContent: "center", flexWrap: "wrap" }}>
            {line.split(" ").map((wd, wi) => {
              const i = k++;
              const o = lin(x.frame, 2 + i * per, 8 + i * per, 0, 1, outCubic);
              return (
                <span key={wi} style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: size, letterSpacing: "-0.035em", lineHeight: 1.08, opacity: 0.15 + 0.85 * o,
                  color: o > 0.98 ? x.c.fg : hexA(x.c.fg, 0.35 + 0.65 * o), transform: `translateY(${(1 - o) * size * 0.12}px)` }}>
                  {wd}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <Sub x={x} text={x.scene.subtitle} delay={Math.round(words.length * per) + 6} />
    </Center>
  );
}

/** A bento grid of live tiles (each with its own tiny loop) assembling in a cascade. */
export function BentoGrid(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 9);
  const cols = x.vertical ? 2 : 4;
  const spans = x.vertical ? [2, 1, 1, 2, 1, 1, 2, 1, 1] : [2, 1, 1, 1, 1, 2, 1, 2, 1];
  const W = x.w * (x.vertical ? 0.9 : 0.86);
  const gap = x.u * 1.4;
  const cellW = (W - gap * (cols - 1)) / cols;
  const rowsNeeded = Math.ceil(items.reduce((n, _, i) => n + spans[i], 0) / cols);
  const cellH = Math.min(cellW * 0.62, (x.h * (x.vertical ? 0.62 : 0.66) - gap * (rowsNeeded - 1)) / rowsNeeded);
  const loop = (i: number) => {
    const t = x.frame / x.fps;
    switch (i % 4) {
      case 0:
        return <div style={{ display: "flex", alignItems: "flex-end", gap: x.u * 0.5, height: cellH * 0.3 }}>{[0.4, 0.7, 0.5, 0.9, 0.65].map((h, j) => <div key={j} style={{ width: x.u * 1.2, height: `${(h * (0.75 + 0.25 * Math.sin(t * 4 + j))) * 100}%`, background: x.c.accent, borderRadius: x.u * 0.3 }} />)}</div>;
      case 1:
        return <div style={{ width: x.u * 3, height: x.u * 3, borderRadius: "50%", background: x.c.accent, transform: `scale(${0.8 + 0.4 * x.pulse})`, boxShadow: `0 0 ${x.u * 3}px ${hexA(x.c.accent, 0.6)}` }} />;
      case 2:
        return <Check size={x.u * 4} color={x.c.accent} draw={lin(x.frame, 14 + i * 3, 24 + i * 3, 0, 1)} />;
      default:
        return <div style={{ width: cellW * 0.5, height: x.u * 0.8, borderRadius: x.u, background: hexA(x.c.fg, 0.12) }}><div style={{ width: `${((t * 30) % 100)}%`, height: "100%", borderRadius: x.u, background: x.c.accent }} /></div>;
    }
  };
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.4)} color={x.c.fg} /> : null}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${cellW}px)`, gridAutoRows: `${cellH}px`, gap }}>
        {items.map((it, i) => {
          const s = springy(x, 4 + i * 2.5, { damping: 16, stiffness: 170, mass: 0.7 });
          const hero = i === 0;
          return (
            <div key={i} style={{ gridColumn: `span ${Math.min(cols, spans[i])}`, borderRadius: x.u * 2, padding: x.u * 2, display: "flex", flexDirection: "column", justifyContent: "space-between",
              background: hero ? `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})` : hexA(x.c.fg, 0.07), border: `1px solid ${hexA(x.c.fg, 0.1)}`,
              opacity: Math.min(1, s * 1.4), transform: `scale(${0.86 + 0.14 * s})` }}>
              {hero ? <div /> : loop(i)}
              <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: Math.min(x.u * (x.vertical ? 3.4 : 2.5), cellH * 0.2), color: hero ? "#FFFFFF" : x.c.fg, lineHeight: 1.15, letterSpacing: "-0.02em" }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Center>
  );
}

/** "Two sizes": a wide and a tall slab side by side, labelled like size options. */
export function TwoSizes(x: Ctx) {
  const labels = x.scene.items?.length ? x.scene.items : ["Long", "Short"];
  const H = x.h * (x.vertical ? 0.3 : 0.48);
  const wideW = Math.min(H * 1.7778, x.w * (x.vertical ? 0.86 : 0.5));
  const wideH = wideW / 1.7778;
  const tallH = x.vertical ? x.h * 0.34 : H;
  const tallW = tallH * 0.5625;
  const a = springy(x, 0, { damping: 17, stiffness: 140, mass: 0.8 });
  const b = springy(x, 6, { damping: 17, stiffness: 140, mass: 0.8 });
  const frame = (w: number, h: number, s: number, label: string, rot: number) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: x.u * 2, opacity: Math.min(1, s * 1.5), transform: `perspective(1600px) rotateY(${rot * (1 - s)}deg) translateY(${(1 - s) * x.u * 10}px)` }}>
      <div style={{ width: w, height: h, borderRadius: x.u * 1.6, overflow: "hidden", boxShadow: `0 ${x.u * 3}px ${x.u * 10}px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.2)` }}>
        <Screen x={x} width={w} height={h} />
      </div>
      <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3.4 : 2.6), color: x.c.fg }}>{label}</div>
    </div>
  );
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.4)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", flexDirection: x.vertical ? "column" : "row", alignItems: "center", gap: x.u * 5 }}>
        {frame(wideW, wideH, a, labels[0] ?? "Long", -30)}
        {frame(tallW, tallH, b, labels[1] ?? "Short", 30)}
      </div>
    </Center>
  );
}

/** "Available today" and the address, very large. */
export function Availability(x: Ctx) {
  const domain = x.spec.brand.domain ?? x.spec.brand.name;
  const dsize = fitSize([domain], x.w * 0.86, x.u * (x.vertical ? 11 : 10), 0.58);
  return (
    <Center gap={x.u * 2.4}>
      <Words x={x} text={x.scene.title ?? "Available today"} size={x.u * (x.vertical ? 6 : 4.6)} color={hexA(x.c.fg, 0.75)} weight={600} />
      <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: dsize, letterSpacing: "-0.04em", lineHeight: 1.05, opacity: lin(x.frame, 8, 16, 0, 1), transform: `scale(${lin(x.frame, 8, 20, 0.92, 1, outCubic)})`,
        backgroundImage: `linear-gradient(90deg, ${x.c.fg}, ${x.c.accent}, ${x.c.accent2})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
        {domain}
      </div>
      <Sub x={x} text={x.scene.subtitle} delay={18} />
    </Center>
  );
}

/** The pause: black, a small line in the middle, nothing else. */
export function OneMoreThing(x: Ctx) {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * (x.vertical ? 4.2 : 3.2), color: "#E8E8EE", opacity: lin(x.frame, 4, 14, 0, 1) * lin(x.frame, x.len - 4, x.len, 1, 0) }}>
        {x.scene.title ?? "One more thing."}
      </div>
    </AbsoluteFill>
  );
}

// ── cinematic hook ────────────────────────────────────────────────────────────

/** An hourglass whose sand is tiny glowing video frames, pouring through the neck. */
export function Hourglass(x: Ctx) {
  const H = x.h * (x.vertical ? 0.42 : 0.6);
  const W = H * 0.62;
  const p = lin(x.frame, 0, x.len, 0.15, 0.9);
  const glass = `M0,0 H${W} C${W},${H * 0.3} ${W * 0.56},${H * 0.42} ${W * 0.53},${H * 0.5} C${W * 0.56},${H * 0.58} ${W},${H * 0.7} ${W},${H} H0 C0,${H * 0.7} ${W * 0.44},${H * 0.58} ${W * 0.47},${H * 0.5} C${W * 0.44},${H * 0.42} 0,${H * 0.3} 0,0 Z`;
  const grains = Array.from({ length: 40 }, (_, i) => {
    const seed = (i * 7919) % 1000 / 1000;
    const t = ((x.frame / x.fps) * 1.4 + seed) % 1;
    return { y: H * 0.47 + t * H * 0.45, dx: (seed - 0.5) * W * 0.06 * t, o: 1 - t * 0.6 };
  });
  return (
    <Center gap={x.u * 4}>
      <div style={{ position: "relative", width: W, height: H, transform: `rotate(${Math.sin(x.frame / 60) * 2}deg)` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <defs>
            <linearGradient id="hg" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" /><stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.04" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0.2" /></linearGradient>
            <clipPath id="hgc"><path d={glass} /></clipPath>
          </defs>
          <g clipPath="url(#hgc)">
            <rect x={0} y={H * 0.5 * p} width={W} height={H * 0.5 * (1 - p) - 2} fill={hexA(x.c.accent, 0.85)} />
            <path d={`M0,${H} L${W},${H} L${W},${H - H * 0.36 * p} Q${W / 2},${H - H * 0.46 * p} 0,${H - H * 0.36 * p} Z`} fill={hexA(x.c.accent, 0.85)} />
          </g>
          {grains.map((g, i) => <rect key={i} x={W / 2 - x.u * 0.45 + g.dx} y={g.y} width={x.u * 0.9} height={x.u * 0.55} rx={x.u * 0.1} fill={i % 3 ? x.c.accent : "#FFFFFF"} opacity={g.o} />)}
          <path d={glass} fill="url(#hg)" stroke="rgba(255,255,255,0.6)" strokeWidth={x.u * 0.25} />
          <rect x={-W * 0.08} y={-x.u * 1.4} width={W * 1.16} height={x.u * 1.6} rx={x.u * 0.5} fill={hexA(x.c.fg, 0.8)} />
          <rect x={-W * 0.08} y={H - x.u * 0.2} width={W * 1.16} height={x.u * 1.6} rx={x.u * 0.5} fill={hexA(x.c.fg, 0.8)} />
        </svg>
      </div>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5.6 : 4.4)} color={x.c.fg} delay={8} weight={700} lines={wrapLines(x.scene.title, x.vertical ? 18 : 32)} /> : null}
    </Center>
  );
}

/** One. Two. Three.: a giant numeral slams in on each count with a shockwave ring. */
export function CountHits(x: Ctx) {
  const items = x.scene.items?.length ? x.scene.items : ["One", "Two", "Three"];
  const per = Math.max(4, Math.floor(x.len / items.length));
  const i = Math.min(items.length - 1, Math.floor(x.frame / per));
  const local = x.frame - i * per;
  const s = spring({ frame: local, fps: x.fps, config: { damping: 11, stiffness: 300, mass: 0.6 } });
  const ring = lin(local, 0, 10, 0, 1, outExpo);
  return (
    <Center gap={x.u * 2}>
      <div style={{ position: "absolute", width: x.u * 60, height: x.u * 60, borderRadius: "50%", border: `${x.u * 0.6}px solid ${x.c.accent}`, transform: `scale(${0.2 + ring})`, opacity: 1 - ring }} />
      <div style={{ fontFamily: fonts.montserrat, fontWeight: 800, fontSize: x.u * (x.vertical ? 46 : 40), lineHeight: 0.9, color: x.c.fg, transform: `scale(${2.2 - 1.2 * s})`, textShadow: `0 ${x.u}px ${x.u * 4}px rgba(0,0,0,0.6)` }}>{i + 1}</div>
      <div style={{ fontFamily: fonts.montserrat, fontWeight: 800, fontSize: x.u * (x.vertical ? 6 : 4.6), color: x.c.accent, letterSpacing: "0.3em", opacity: lin(local, 2, 5, 0, 1) }}>{items[i].toUpperCase()}</div>
    </Center>
  );
}

/** The silence beat: near-black, one small line. */
export function Blackout(x: Ctx) {
  return (
    <AbsoluteFill style={{ backgroundColor: "#020203", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: fonts.montserrat, fontWeight: 800, fontSize: x.u * (x.vertical ? 7 : 5.5), color: x.c.fg, letterSpacing: "0.04em", opacity: lin(x.frame, 3, 9, 0, 1) * lin(x.frame, x.len - 5, x.len, 1, 0.2) }}>
        {x.scene.title ?? ""}
      </div>
    </AbsoluteFill>
  );
}

// ── brand film ────────────────────────────────────────────────────────────────

/** An editorial serif statement over the brand's footage or a soft stage; words light up as they land. */
export function SerifStatement(x: Ctx) {
  const text = x.scene.title ?? "";
  const lines = wrapLines(text, x.vertical ? 18 : 30);
  const size = fitSize(lines, x.w * 0.84, x.u * (x.vertical ? 10 : 8), 0.46);
  const words = text.split(/\s+/).filter(Boolean);
  const per = Math.max(2, Math.min(6, (x.len * 0.5) / Math.max(1, words.length)));
  const push = 1 + 0.06 * lin(x.frame, 0, x.len, 0, 1);
  let k = 0;
  const media = x.scene.video || x.scene.image;
  return (
    <AbsoluteFill>
      {media ? (
        <AbsoluteFill style={{ transform: `scale(${push})` }}>
          <Screen x={x} width={x.w} height={x.h} />
          <AbsoluteFill style={{ background: `linear-gradient(180deg, ${hexA(x.c.bg, 0.35)}, ${hexA(x.c.bg, 0.8)})` }} />
        </AbsoluteFill>
      ) : null}
      <Center gap={x.u * 3}>
        {x.scene.subtitle ? <div style={{ fontFamily: fonts.mono, fontWeight: 500, fontSize: x.u * (x.vertical ? 2.4 : 1.8), letterSpacing: "0.3em", color: x.c.accent, opacity: lin(x.frame, 0, 10, 0, 1) }}>{x.scene.subtitle.toUpperCase()}</div> : null}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.05 }}>
          {lines.map((line, li) => (
            <div key={li} style={{ display: "flex", gap: size * 0.24, flexWrap: "wrap", justifyContent: "center" }}>
              {line.split(" ").map((wd, wi) => {
                const i = k++;
                const o = lin(x.frame, 4 + i * per, 12 + i * per, 0, 1, outCubic);
                return <span key={wi} style={{ fontFamily: fonts.serif, fontWeight: 500, fontSize: size, lineHeight: 1.1, color: x.c.fg, opacity: 0.12 + 0.88 * o, transform: `translateY(${(1 - o) * size * 0.08}px)` }}>{wd}</span>;
              })}
            </div>
          ))}
        </div>
        <div style={{ width: x.w * 0.12 * lin(x.frame, 8, 30, 0, 1, inOut), height: 1.5, background: x.c.accent, opacity: 0.8 }} />
      </Center>
    </AbsoluteFill>
  );
}

/** Three values side by side (stacked on vertical), each with a roman numeral, thin rules between. */
export function ValueTriptych(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 3);
  const numerals = ["I", "II", "III"];
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <div style={{ fontFamily: fonts.serif, fontWeight: 500, fontSize: x.u * (x.vertical ? 7 : 6), color: x.c.fg, opacity: lin(x.frame, 0, 10, 0, 1) }}>{x.scene.title}</div> : null}
      <div style={{ display: "flex", flexDirection: x.vertical ? "column" : "row", gap: x.vertical ? x.u * 4 : 0 }}>
        {items.map((it, i) => {
          const o = lin(x.frame, 6 + i * 8, 16 + i * 8, 0, 1, outCubic);
          return (
            <div key={i} style={{ width: x.vertical ? x.w * 0.8 : x.w * 0.26, padding: `0 ${x.u * 2.4}px`, borderLeft: !x.vertical && i ? `1px solid ${hexA(x.c.fg, 0.2)}` : undefined, textAlign: "center", opacity: o, transform: `translateY(${(1 - o) * x.u * 3}px)` }}>
              <div style={{ fontFamily: fonts.serif, fontWeight: 700, fontSize: x.u * (x.vertical ? 6 : 5), color: x.c.accent }}>{numerals[i]}</div>
              <div style={{ fontFamily: fonts.serif, fontWeight: 500, fontSize: x.u * (x.vertical ? 7 : 5.6), color: x.c.fg, lineHeight: 1.15, marginTop: x.u }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Center>
  );
}

// ── making-of ─────────────────────────────────────────────────────────────────

/** An editor: a viewer above, tracks below; clips slide in and snap, the playhead runs, a cut splits a clip. */
export function EditorTimeline(x: Ctx) {
  const W = x.w * (x.vertical ? 0.94 : 0.86);
  const viewerH = x.h * (x.vertical ? 0.3 : 0.4);
  const viewerW = Math.min(W, viewerH * (x.vertical ? 0.9 : 1.7778));
  const tracks = [
    { label: "T1", color: x.c.accent2, clips: [[0.05, 0.3], [0.42, 0.7]] },
    { label: "V1", color: x.c.accent, clips: [[0, 0.22], [0.22, 0.5], [0.5, 0.78], [0.78, 1]] },
    { label: "A1", color: "#3FB68B", clips: [[0, 1]] },
    { label: "A2", color: "#8A7CFF", clips: [[0, 1]] },
  ];
  const playhead = lin(x.frame, 6, x.len, 0, 1);
  const k = W / 100;
  return (
    <Center gap={x.u * 2.4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5.6 : 4.2)} color={x.c.fg} /> : null}
      <div style={{ width: W, borderRadius: k * 1.4, background: "#0C0D12", border: `1px solid ${hexA("#FFFFFF", 0.08)}`, padding: k * 1.6, display: "flex", flexDirection: "column", gap: k * 1.4, boxShadow: `0 ${x.u * 3}px ${x.u * 10}px rgba(0,0,0,0.5)` }}>
        <div style={{ alignSelf: "center", width: viewerW, height: viewerH, borderRadius: k * 0.8, overflow: "hidden", position: "relative" }}>
          <Screen x={x} width={viewerW} height={viewerH} />
          <div style={{ position: "absolute", left: k, bottom: k * 0.8, fontFamily: fonts.mono, fontWeight: 700, fontSize: k * 1.4, color: "#FFFFFF", background: "rgba(0,0,0,0.55)", padding: `${k * 0.2}px ${k * 0.6}px`, borderRadius: k * 0.3 }}>
            {`00:00:${String(Math.floor(playhead * 30)).padStart(2, "0")}:${String(x.frame % 30).padStart(2, "0")}`}
          </div>
        </div>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: k * 0.6 }}>
          {tracks.map((t, ti) => (
            <div key={t.label} style={{ display: "flex", alignItems: "center", gap: k * 1 }}>
              <div style={{ width: k * 3.4, fontFamily: fonts.mono, fontWeight: 700, fontSize: k * 1.3, color: "#8A8D99" }}>{t.label}</div>
              <div style={{ position: "relative", flex: 1, height: k * (t.label.startsWith("A") ? 3.4 : 4.2), background: "rgba(255,255,255,0.03)", borderRadius: k * 0.4 }}>
                {t.clips.map(([a, b], ci) => {
                  const arrive = springy(x, 2 + ti * 3 + ci * 2, { damping: 16, stiffness: 220, mass: 0.6 });
                  const audio = t.label.startsWith("A");
                  return (
                    <div key={ci} style={{ position: "absolute", top: 0, bottom: 0, left: `${a * 100}%`, width: `calc(${(b - a) * 100}% - ${k * 0.3}px)`, borderRadius: k * 0.4,
                      background: hexA(t.color, audio ? 0.35 : 0.8), border: `1px solid ${hexA(t.color, 0.9)}`, overflow: "hidden",
                      transform: `translateX(${(1 - arrive) * W * 0.3}px)`, opacity: Math.min(1, arrive * 2) }}>
                      {audio ? (
                        <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10">
                          <path d={Array.from({ length: 100 }, (_, j) => `M${j},${5 - 4 * Math.abs(Math.sin(j * (ti + 1) * 0.37) * Math.cos(j * 0.11))} V${5 + 4 * Math.abs(Math.sin(j * (ti + 1) * 0.37) * Math.cos(j * 0.11))}`).join(" ")} stroke={t.color} strokeWidth="0.6" />
                        </svg>
                      ) : (
                        <div style={{ fontFamily: fonts.mono, fontSize: k * 1.1, color: "#FFFFFF", padding: k * 0.4, whiteSpace: "nowrap" }}>{ti === 0 ? "Title" : `clip_${ci + 1}`}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <div style={{ position: "absolute", top: -k * 0.6, bottom: -k * 0.6, left: `calc(${k * 4.4}px + (100% - ${k * 4.4}px) * ${playhead})`, width: 2, background: "#FF3B3B" }}>
            <div style={{ position: "absolute", top: 0, left: -k * 0.6, width: k * 1.2, height: k * 1.2, background: "#FF3B3B", clipPath: "polygon(0 0,100% 0,50% 100%)" }} />
          </div>
        </div>
      </div>
    </Center>
  );
}

/** An exploded view: the edit's layers separate in depth, each labelled, then stack back together. */
export function LayersExplode(x: Ctx) {
  const labels = (x.scene.items?.length ? x.scene.items : ["Footage", "Captions", "Motion", "Sound"]).slice(0, 5);
  const W = x.vertical ? x.w * 0.5 : x.w * 0.28;
  const H = W * 0.62;
  const open = lin(x.frame, 4, 20, 0, 1, inOut) * lin(x.frame, x.len - 14, x.len - 2, 1, 0, inOut);
  const gapZ = x.u * (x.vertical ? 7 : 5.5);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: x.u * 3 }}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5.6 : 4.2)} color={x.c.fg} /> : null}
      <div style={{ position: "relative", width: W * 1.6, height: H * 2.2, perspective: x.u * 300 }}>
        {labels.map((lb, i) => {
          const z = (i - (labels.length - 1) / 2) * gapZ * open;
          const colors = [x.c.accent, x.c.accent2, "#3FB68B", "#8A7CFF", "#F2B84B"];
          return (
            <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2,
              transform: `rotateX(58deg) rotateZ(-38deg) translateZ(${-z * 2.2}px)`, borderRadius: x.u * 1.2, border: `1.5px solid ${hexA(colors[i % 5], 0.9)}`,
              background: i === 0 ? undefined : hexA(colors[i % 5], 0.12), overflow: "hidden" }}>
              {i === 0 ? <Screen x={x} width={W} height={H} /> : null}
            </div>
          );
        })}
        {labels.map((lb, i) => {
          const z = (i - (labels.length - 1) / 2) * gapZ * open;
          return (
            <div key={`l${i}`} style={{ position: "absolute", left: x.vertical ? "74%" : "80%", top: `calc(50% + ${z * 2.1}px)`, transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: x.u, opacity: open,
              fontFamily: fonts.mono, fontWeight: 700, fontSize: x.u * (x.vertical ? 2.6 : 2), color: x.c.fg, whiteSpace: "nowrap" }}>
              <span style={{ width: x.u * 4, height: 1.5, background: hexA(x.c.fg, 0.5), display: "inline-block" }} />
              {lb.toUpperCase()}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

/** Raw on one side, the finished edit on the other, a wipe line sweeping across. */
export function BeforeAfter(x: Ctx) {
  const labels = x.scene.items?.length ? x.scene.items : ["Raw", "Edited"];
  const W = x.vertical ? x.w * 0.9 : x.w * 0.74;
  const H = x.vertical ? W * 1.25 : W * 0.5625;
  const p = lin(x.frame, 6, x.len - 8, 0.08, 0.92, inOut);
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5.6 : 4.2)} color={x.c.fg} /> : null}
      <div style={{ position: "relative", width: W, height: H, borderRadius: x.u * 1.6, overflow: "hidden", boxShadow: `0 ${x.u * 3}px ${x.u * 10}px rgba(0,0,0,0.5)` }}>
        <Screen x={x} width={W} height={H} raw />
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${p * 100}%)` }}>
          <Screen x={x} width={W} height={H} />
          <div style={{ position: "absolute", left: "8%", right: "8%", bottom: "22%", textAlign: "center", fontFamily: fonts.montserrat, fontWeight: 800, fontSize: x.u * (x.vertical ? 5 : 3.6), color: "#FFFFFF", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>
            {x.spec.brand.tagline ?? x.spec.brand.name}
          </div>
        </div>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${p * 100}%`, width: x.u * 0.4, marginLeft: -x.u * 0.2, background: "#FFFFFF", boxShadow: `0 0 ${x.u * 2}px ${x.c.accent}` }} />
        {[0, 1].map((i) => (
          <div key={i} style={{ position: "absolute", bottom: x.u * 1.6, [i ? "right" : "left"]: x.u * 1.6, padding: `${x.u * 0.6}px ${x.u * 1.4}px`, borderRadius: x.u, background: i ? x.c.accent : "rgba(0,0,0,0.6)",
            fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 2.6 : 2), color: "#FFFFFF", letterSpacing: "0.1em" }}>
            {labels[i]?.toUpperCase()}
          </div>
        ))}
      </div>
    </Center>
  );
}

/** A waveform whose silences close up, then a big "0" for the dead air that's left. */
export function WaveformCollapse(x: Ctx) {
  const W = x.w * (x.vertical ? 0.9 : 0.8);
  const H = x.h * 0.16;
  const close = lin(x.frame, 8, Math.min(x.len - 10, 30), 0, 1, inOut);
  const gaps = [0.18, 0.43, 0.71];
  const bars = 90;
  const items: ReactNode[] = [];
  let pos = 0;
  for (let i = 0; i < bars; i++) {
    const t = i / bars;
    const inGap = gaps.some((g) => Math.abs(t - g) < 0.05);
    const w = (W / bars) * (inGap ? 1 - close : 1);
    const amp = inGap ? 0.04 : 0.25 + 0.75 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.23));
    items.push(<div key={i} style={{ position: "absolute", left: pos, top: H / 2 - (H * amp) / 2, width: Math.max(0, w - 2), height: H * amp, borderRadius: 2, background: inGap ? hexA(x.c.accent2, 0.6 * (1 - close)) : x.c.accent }} />);
    pos += w;
  }
  return (
    <Center gap={x.u * 3}>
      <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * (x.vertical ? 30 : 24), lineHeight: 1, color: x.c.fg, opacity: lin(x.frame, 20, 28, 0, 1), transform: `scale(${lin(x.frame, 20, 30, 0.7, 1, outExpo)})` }}>
        {x.scene.value ?? 0}
      </div>
      <div style={{ position: "relative", width: pos, height: H }}>{items}</div>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5.6 : 4.2)} color={x.c.fg} delay={24} /> : null}
    </Center>
  );
}

/** A prompt types into an input, it is sent, the machine works (status theatre), and results cascade in, checking off. */
export function PromptGenerate(x: Ctx) {
  const prompt = x.scene.title ?? "";
  const W = x.w * (x.vertical ? 0.9 : 0.66);
  const typeEnd = 4 + prompt.length * 0.8;
  const typed = prompt.slice(0, Math.floor(lin(x.frame, 4, typeEnd, 0, prompt.length)));
  const sent = x.frame >= typeEnd + 4;
  const press = x.frame >= typeEnd + 2 && x.frame < typeEnd + 6 ? 0.9 : 1;
  const statuses = ["Reading", "Planning", "Building"];
  const working = sent ? Math.floor((x.frame - typeEnd - 4) / 6) : -1;
  const results = (x.scene.items ?? []).slice(0, 4);
  const resultsAt = typeEnd + 4 + statuses.length * 6;
  return (
    <Center gap={x.u * 2.4}>
      <Glass x={x} style={{ width: W, padding: x.u * 2, display: "flex", alignItems: "center", gap: x.u * 1.6 }}>
        <div style={{ flex: 1, fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 4 : 3.4), color: x.c.fg, minHeight: x.u * 3 }}>
          {typed}
          {!sent ? <span style={{ display: "inline-block", width: 2, height: "1em", verticalAlign: "-0.15em", marginLeft: 2, background: Math.floor(x.frame / 7) % 2 ? x.c.accent : "transparent" }} /> : null}
        </div>
        <div style={{ width: x.u * 5.4, height: x.u * 5.4, borderRadius: "50%", background: x.c.accent, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${press})`, flexShrink: 0 }}>
          <svg width={x.u * 2.6} height={x.u * 2.6} viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      </Glass>
      {sent && x.frame < resultsAt ? (
        <div style={{ display: "flex", alignItems: "center", gap: x.u * 1.2, fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3 : 2.2), color: x.c.muted }}>
          <svg width={x.u * 3} height={x.u * 3} viewBox="0 0 24 24" style={{ transform: `rotate(${x.frame * 18}deg)` }}><circle cx="12" cy="12" r="9" stroke={x.c.accent} strokeWidth="3" fill="none" strokeDasharray="40 20" /></svg>
          {statuses[Math.min(statuses.length - 1, Math.max(0, working))]}…
        </div>
      ) : null}
      <div style={{ width: W, display: "flex", flexDirection: "column", gap: x.u * 1.2 }}>
        {results.map((r, i) => {
          const f = x.frame - resultsAt - i * 4;
          if (f < 0) return null;
          const o = lin(f, 0, 6, 0, 1, outCubic);
          return (
            <Glass key={i} x={x} style={{ padding: `${x.u * 1.4}px ${x.u * 2}px`, display: "flex", alignItems: "center", gap: x.u * 1.4, opacity: o, transform: `translateY(${(1 - o) * x.u * 3}px)` }}>
              <Check size={x.u * (x.vertical ? 4 : 3.2)} color={x.c.accent} draw={lin(f, 2, 10, 0, 1)} />
              <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3.8 : 3), color: x.c.fg }}>{r}</div>
            </Glass>
          );
        })}
      </div>
    </Center>
  );
}

// ── endings ───────────────────────────────────────────────────────────────────

/** Glow on an empty field; the mark blooms from zero, slides left as the wordmark reveals; an underline sweeps; a line below. */
export function LogoLockup(x: Ctx) {
  const name = x.spec.brand.name;
  const markSize = x.u * (x.vertical ? 14 : 12);
  const nameSize = fitSize([name], x.w * 0.62, x.u * (x.vertical ? 12 : 10), 0.62);
  const glow = lin(x.frame, 0, 8, 0, 1) * lin(x.frame, 8, 22, 1, 0.35);
  const bloom = springy(x, 6, { damping: 11, stiffness: 190, mass: 0.6 });
  const reveal = lin(x.frame, 16, 28, 0, 1, outExpo);
  const nameW = name.length * nameSize * 0.62;
  // How wide the mark is drawn (a logo keeps its own shape), so the name sits just right of it.
  const markW = logoSrc(x) ? logoBox(x.spec.brand.logoAspect ?? 1, markSize, x.w * 0.72).w : markSize;
  const slide = -(nameW / 2 + x.u) * reveal;
  const under = lin(x.frame, 26, 38, 0, 1, inOut);
  if (logoIsWordmark(x)) {
    // A wordmark logo blooms in the glow, an underline sweeps under it, then the line below.
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", width: x.u * 70, height: x.u * 70, borderRadius: "50%", background: `radial-gradient(circle, ${hexA(x.c.accent, 0.45 * glow)}, transparent 60%)` }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: x.u * 1.4 }}>
          <Mark x={x} size={markSize * 1.7} build={bloom} maxW={x.w * 0.7} />
          <div style={{ height: x.u * 0.45, width: x.w * 0.3 * under, background: `linear-gradient(90deg, ${x.c.accent}, ${x.c.accent2})`, borderRadius: x.u }} />
          <Sub x={x} text={x.scene.subtitle ?? x.spec.brand.tagline} delay={32} />
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", width: x.u * 70, height: x.u * 70, borderRadius: "50%", background: `radial-gradient(circle, ${hexA(x.c.accent, 0.45 * glow)}, transparent 60%)` }} />
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <div style={{ transform: `translateX(${slide}px) rotate(${(1 - bloom) * -30}deg)` }}>
          <Mark x={x} size={markSize} build={bloom} />
        </div>
        <div style={{ position: "absolute", left: markW + x.u * 2 + slide, top: "50%", transform: "translateY(-50%)", clipPath: `inset(0 ${(1 - reveal) * 100}% 0 0)` }}>
          <div style={{ fontFamily: nameFamily(x), fontWeight: 800, fontSize: nameSize, color: x.c.fg, letterSpacing: "-0.02em", whiteSpace: "nowrap", lineHeight: 1 }}>{name}</div>
          <div style={{ height: x.u * 0.45, marginTop: x.u * 0.8, width: `${under * 100}%`, background: `linear-gradient(90deg, ${x.c.accent}, ${x.c.accent2})`, borderRadius: x.u }} />
        </div>
      </div>
      <div style={{ position: "absolute", top: `calc(50% + ${markSize * 0.75}px)` }}>
        <Sub x={x} text={x.scene.subtitle ?? x.spec.brand.tagline} delay={32} />
      </div>
    </AbsoluteFill>
  );
}

/** The end card: small mark, the address very large in a pill, a line of fine print; held dead still. */
export function UrlEndcard(x: Ctx) {
  const domain = x.spec.brand.domain ?? x.spec.brand.name;
  const size = fitSize([domain], x.w * 0.78, x.u * (x.vertical ? 9 : 8), 0.6);
  const s = springy(x, 0, { damping: 16, stiffness: 160, mass: 0.7 });
  const out = lin(x.frame, x.len - 8, x.len, 1, 0);
  return (
    <Center gap={x.u * 2.6}>
      <div style={{ opacity: out, display: "flex", flexDirection: "column", alignItems: "center", gap: x.u * 2.6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: x.u * 1.6, opacity: Math.min(1, s * 1.5) }}>
          <Mark x={x} size={x.u * (x.vertical ? 8 : 6.4) * (logoIsWordmark(x) ? 1.4 : 1)} build={s} maxW={x.w * 0.5} />
          {logoIsWordmark(x) ? null : <div style={{ fontFamily: nameFamily(x), fontWeight: 800, fontSize: x.u * (x.vertical ? 5.4 : 4.2), color: x.c.fg }}>{x.spec.brand.name}</div>}
        </div>
        {x.scene.title ? <div style={{ fontFamily: x.spec.brand.font === "serif" ? fonts.serif : fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 4.6 : 3.6), color: x.c.fg, opacity: lin(x.frame, 6, 14, 0, 1), textAlign: "center" }}>{x.scene.title}</div> : null}
        <div style={{ padding: `${size * 0.18}px ${size * 0.5}px`, borderRadius: size, border: `2px solid ${hexA(x.c.accent, 0.9)}`, background: hexA(x.c.accent, 0.1), transform: `scale(${0.9 + 0.1 * s + x.pulse * 0.01})`,
          fontFamily: fonts.inter, fontWeight: 800, fontSize: size, color: x.c.fg, letterSpacing: "-0.02em", opacity: lin(x.frame, 8, 16, 0, 1) }}>
          {domain}
        </div>
        {x.scene.subtitle ? <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * (x.vertical ? 2.6 : 2), color: x.c.muted, opacity: lin(x.frame, 16, 24, 0, 1) }}>{x.scene.subtitle}</div> : null}
      </div>
    </Center>
  );
}
