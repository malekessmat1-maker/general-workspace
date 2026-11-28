import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Img, spring } from "remotion";
import { fonts } from "./fonts";
import { Center, Check, chrome, Cross, type Ctx, decimalsOf, fitSize, fmt, Glass, glyphs, hexA, inOut, lin, logoIsWordmark, Mark, nameFamily, outCubic, outExpo, settle, Sub, titleBlock, Words, wrapLines } from "./LaunchKit";

/** The product-launch templates: titles, numbers, features, product UI, logos and the call to action. */

// ── the scenes ────────────────────────────────────────────────────────────────

export function KineticTitle(x: Ctx) {
  const { upper, size } = titleBlock(x, x.scene.title ?? x.spec.brand.name, x.vertical ? 12 : 20, x.u * (x.vertical ? 17 : 13));
  const chars = upper.length <= 16;
  const bar = lin(x.frame, 8, 22, 0, 1, outExpo);
  return (
    <Center gap={x.u * 2.5}>
      {chars ? (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
          {glyphs(upper).map((ch, i) => {
            const s = spring({ frame: x.frame - i * 1.3, fps: x.fps, config: { damping: 12, stiffness: 210, mass: 0.6 } });
            return (
              <span key={i} style={{ display: "inline-block", whiteSpace: "pre", fontFamily: x.family, fontWeight: 800, fontSize: size, color: x.c.fg, lineHeight: 1,
                transform: `translateY(${(1 - s) * size * 0.9}px) scale(${0.6 + 0.4 * s + x.pulse * 0.012})`, opacity: Math.min(1, s * 1.5),
                textShadow: `0 0 ${Math.min(size * 0.15, x.u * 3)}px ${hexA(x.c.accent, 0.35 * x.spec.look.glow)}` }}>
                {ch}
              </span>
            );
          })}
        </div>
      ) : (
        <Words x={x} text={upper} lines={wrapLines(upper, x.vertical ? 12 : 20)} size={size} color={x.c.fg} accentLast />
      )}
      <div style={{ height: x.u * 0.7, width: x.w * 0.22 * bar, background: `linear-gradient(90deg, ${x.c.accent}, ${x.c.accent2})`, borderRadius: x.u }} />
      <Sub x={x} text={x.scene.subtitle} delay={12} />
    </Center>
  );
}

export function WordStack(x: Ctx) {
  const words = (x.scene.items?.length ? x.scene.items : (x.scene.title ?? "").split(/\s+/)).slice(0, 6);
  const per = Math.max(4, Math.floor((x.len - 6) / Math.max(1, words.length)));
  const size = fitSize(words.map((w) => w.toUpperCase()), x.w * 0.84, x.u * (x.vertical ? 19 : 15), x.ratio);
  return (
    <Center gap={0}>
      {words.map((wd, i) => {
        const s = spring({ frame: x.frame - i * per, fps: x.fps, config: { damping: 11, stiffness: 240, mass: 0.6 } });
        const active = x.frame >= i * per && (i === words.length - 1 || x.frame < (i + 1) * per);
        return (
          <div key={i} style={{ fontFamily: x.family, fontWeight: 800, fontSize: size * 0.9, lineHeight: 0.98, textTransform: "uppercase", letterSpacing: "-0.02em",
            color: active ? x.c.accent : x.c.fg, opacity: x.frame < i * per ? 0 : active ? 1 : 0.28,
            transform: `scale(${1.5 - 0.5 * s})`, textShadow: active ? `0 0 ${Math.min(size * 0.15, x.u * 3)}px ${hexA(x.c.accent, 0.35)}` : undefined }}>
            {wd}
          </div>
        );
      })}
    </Center>
  );
}

export function TypeOn(x: Ctx) {
  const text = x.scene.title ?? "";
  const per = Math.max(0.6, Math.min(2.2, (x.len * 0.55) / Math.max(1, text.length)));
  const shown = Math.min(text.length, Math.floor(x.frame / per));
  const lines = wrapLines(text, x.vertical ? 16 : 28);
  const size = fitSize(lines, x.w * 0.86, x.u * (x.vertical ? 9 : 7.5), 0.6);
  const caret = Math.floor(x.frame / 8) % 2 === 0 || shown < text.length;
  return (
    <Center gap={x.u * 3}>
      <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: size, color: x.c.fg, lineHeight: 1.1, textAlign: "center", maxWidth: x.w * 0.88, letterSpacing: "-0.03em" }}>
        {text.slice(0, shown)}
        <span style={{ display: "inline-block", width: size * 0.08, height: size * 0.95, marginLeft: size * 0.06, verticalAlign: "-0.12em", background: caret ? x.c.accent : "transparent" }} />
      </div>
      <Sub x={x} text={x.scene.subtitle} delay={Math.round(text.length * per) + 4} />
    </Center>
  );
}

export function SplitReveal(x: Ctx) {
  const { upper, size } = titleBlock(x, x.scene.title ?? "", x.vertical ? 11 : 18, x.u * (x.vertical ? 16 : 12));
  const open = lin(x.frame, 2, 14, 0, 1, outExpo);
  const half = (top: boolean) => (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", clipPath: top ? "inset(0 0 50% 0)" : "inset(50% 0 0 0)",
      transform: `translateX(${(top ? -1 : 1) * (1 - open) * x.w * 0.6}px)` }}>
      <div style={{ fontFamily: x.family, fontWeight: 800, fontSize: size, color: x.c.fg, lineHeight: 1, textAlign: "center", padding: "0 6%" }}>{upper}</div>
    </div>
  );
  const line = lin(x.frame, 0, 10, 0, 1, outExpo);
  return (
    <AbsoluteFill>
      {half(true)}
      {half(false)}
      <div style={{ position: "absolute", top: "50%", left: "50%", height: x.u * 0.35, width: x.w * 0.9 * line, transform: "translate(-50%,-50%)", background: x.c.accent, opacity: 1 - lin(x.frame, 14, 24, 0, 1) }} />
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: x.h * 0.3 }}>
        <Sub x={x} text={x.scene.subtitle} delay={12} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function GlitchTitle(x: Ctx) {
  const { upper, size } = titleBlock(x, x.scene.title ?? "", x.vertical ? 9 : 16, x.u * (x.vertical ? 24 : 16));
  const burst = x.frame < 10 || (x.frame % 23 < 3 && x.frame < x.len - 8);
  const dx = burst ? (((x.frame * 53) % 9) - 4) * x.u * 0.25 : 0;
  const layer = (color: string, ox: number, blend?: CSSProperties["mixBlendMode"]) => (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translateX(${ox}px)`, mixBlendMode: blend }}>
      <div style={{ fontFamily: x.family, fontWeight: 800, fontSize: size, color, lineHeight: 1, textAlign: "center", padding: "0 6%" }}>{upper}</div>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      {burst ? layer(x.c.accent, dx * 2, "screen") : null}
      {burst ? layer(x.c.accent2, -dx * 2, "screen") : null}
      {layer(x.c.fg, dx)}
      <AbsoluteFill style={{ backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 2px, transparent 2px, transparent 5px)`, opacity: burst ? 0.8 : 0.25 }} />
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: x.h * 0.28 }}>
        <Sub x={x} text={x.scene.subtitle} delay={10} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Marquee(x: Ctx) {
  const items = x.scene.items?.length ? x.scene.items : [x.spec.brand.name];
  const rowText = Array.from({ length: 6 }, () => items.join("  •  ")).join("  •  ").toUpperCase();
  const size = x.u * (x.vertical ? 11 : 9);
  const rows = x.vertical ? 7 : 5;
  return (
    <AbsoluteFill style={{ justifyContent: "center", gap: size * 0.15, transform: "rotate(-6deg) scale(1.15)" }}>
      {Array.from({ length: rows }, (_, r) => {
        const dir = r % 2 === 0 ? -1 : 1;
        const off = ((x.frame * (2 + (r % 3)) * x.u * 0.12) % (x.w * 2)) * dir;
        const solid = r === Math.floor(rows / 2);
        return (
          <div key={r} style={{ whiteSpace: "nowrap", fontFamily: x.family, fontWeight: 800, fontSize: size, lineHeight: 1, transform: `translateX(${off - x.w * (dir > 0 ? 1.5 : 0.2)}px)`,
            color: solid ? x.c.accent : "transparent", WebkitTextStroke: solid ? undefined : `${Math.max(1, x.u * 0.12)}px ${hexA(x.c.fg, 0.35)}` }}>
            {rowText}
          </div>
        );
      })}
      {x.scene.title ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: "rotate(6deg)" }}>
          <Glass x={x} style={{ padding: `${x.u * 2.4}px ${x.u * 4.5}px`, background: x.c.bg }}>
            <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 7 : 5.5)} color={x.c.fg} delay={4} />
          </Glass>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
}

export function Spotlight(x: Ctx) {
  const sx = lin(x.frame, 0, Math.min(x.len, 30), 12, 50, inOut);
  const r = lin(x.frame, 0, 26, 18, 46, outCubic);
  const { upper, lines, size } = titleBlock(x, x.scene.title ?? x.spec.brand.name, x.vertical ? 12 : 20, x.u * (x.vertical ? 14 : 11));
  return (
    <AbsoluteFill>
      <Center gap={x.u * 2.5}>
        <Words x={x} text={upper} lines={lines} size={size} color={x.c.fg} delay={6} accentLast />
        <Sub x={x} text={x.scene.subtitle} delay={16} />
      </Center>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${sx}% 48%, transparent 0%, transparent ${r * 0.55}%, ${hexA(x.c.bg, 0.94)} ${r}%)` }} />
    </AbsoluteFill>
  );
}

export function BigNumber(x: Ctx) {
  const v = x.scene.value ?? 0;
  const p = settle(lin(x.frame, 0, Math.min(x.len * 0.6, 40), 0, 1, outExpo));
  const d = decimalsOf(v);
  const text = `${x.scene.prefix ?? ""}${fmt(v * p, d)}${x.scene.suffix ?? ""}`;
  const final = `${x.scene.prefix ?? ""}${fmt(v, d)}${x.scene.suffix ?? ""}`;
  const size = fitSize([final], x.w * 0.86, x.u * (x.vertical ? 30 : 24), 0.62);
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 13, stiffness: 180 } });
  return (
    <Center gap={x.u * 1.5}>
      <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: size, lineHeight: 1, letterSpacing: "-0.05em", fontVariantNumeric: "tabular-nums",
        backgroundImage: `linear-gradient(180deg, ${x.c.fg}, ${x.c.accent})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        transform: `scale(${0.7 + 0.3 * s + x.pulse * 0.015})` }}>
        {text}
      </div>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 5 : 4)} color={x.c.fg} delay={10} weight={600} /> : null}
      <Sub x={x} text={x.scene.subtitle} delay={18} />
    </Center>
  );
}

export function StatCounter(x: Ctx) {
  const vals = (x.scene.values?.length ? x.scene.values : [x.scene.value ?? 0]).slice(0, 3);
  const labels = x.scene.items ?? [];
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.6)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", flexDirection: x.vertical ? "column" : "row", gap: x.u * 2.5 }}>
        {vals.map((v, i) => {
          const s = spring({ frame: x.frame - 6 - i * 5, fps: x.fps, config: { damping: 16, stiffness: 170 } });
          const p = settle(lin(x.frame, 6 + i * 5, 6 + i * 5 + 30, 0, 1, outExpo));
          const d = decimalsOf(v);
          return (
            <Glass key={i} x={x} style={{ padding: `${x.u * 2.6}px ${x.u * 4}px`, minWidth: x.vertical ? x.w * 0.66 : x.w * 0.22, transform: `translateY(${(1 - s) * x.u * 8}px)`, opacity: Math.min(1, s * 1.5) }}>
              <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * (x.vertical ? 11 : 8.5), color: x.c.accent, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
                {x.scene.prefix ?? ""}{fmt(v * p, d)}{x.scene.units ? x.scene.units[i] ?? "" : i === 0 || !labels.length ? x.scene.suffix ?? "" : ""}
              </div>
              <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * (x.vertical ? 3.4 : 2.4), color: x.c.muted, marginTop: x.u * 0.8 }}>{labels[i] ?? ""}</div>
            </Glass>
          );
        })}
      </div>
    </Center>
  );
}

export function ChartBars(x: Ctx) {
  const vals = (x.scene.values?.length ? x.scene.values : [22, 35, 41, 58, 74, 100]).slice(0, 8);
  const max = Math.max(...vals, 1);
  const labels = x.scene.items ?? [];
  const H = x.h * (x.vertical ? 0.36 : 0.46);
  const bw = Math.min(x.u * 11, (x.w * 0.78) / vals.length - x.u * 1.6);
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.2 : 4.8)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", alignItems: "flex-end", gap: x.u * 1.6, height: H, borderBottom: `2px solid ${hexA(x.c.fg, 0.2)}` }}>
        {vals.map((v, i) => {
          const g = settle(lin(x.frame, 4 + i * 3, 22 + i * 3, 0, 1, outExpo));
          const last = i === vals.length - 1;
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: x.u * 0.8 }}>
              <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * 2.4, color: last ? x.c.accent : x.c.muted, opacity: g }}>{Math.round(v * g)}{x.scene.suffix ?? ""}</div>
              <div style={{ width: bw, height: (H - x.u * 9) * (v / max) * g, borderRadius: `${x.u}px ${x.u}px 0 0`,
                background: last ? `linear-gradient(180deg, ${x.c.accent}, ${x.c.accent2})` : hexA(x.c.fg, 0.18), boxShadow: last ? `0 0 ${x.u * 5}px ${hexA(x.c.accent, 0.45)}` : undefined }} />
              <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * 2, color: x.c.muted, height: x.u * 2.6 }}>{labels[i] ?? ""}</div>
            </div>
          );
        })}
      </div>
    </Center>
  );
}

export function ChartLine(x: Ctx) {
  const vals = (x.scene.values?.length ? x.scene.values : [10, 14, 12, 22, 28, 26, 41, 55, 72, 96]).slice(0, 16);
  const W = x.w * 0.78, H = x.h * (x.vertical ? 0.3 : 0.42);
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0);
  const pts = vals.map((v, i) => [(i / Math.max(1, vals.length - 1)) * W, H - ((v - min) / (max - min || 1)) * H * 0.9 - H * 0.05] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const draw = lin(x.frame, 4, Math.min(x.len - 6, 40), 0, 1, inOut);
  const total = W * 2.2;
  const end = pts[Math.min(pts.length - 1, Math.floor(draw * (pts.length - 1)))];
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.2 : 4.8)} color={x.c.fg} /> : null}
      <svg width={W} height={H} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id="lf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={x.c.accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={x.c.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={0} x2={W} y1={H * g} y2={H * g} stroke={hexA(x.c.fg, 0.08)} strokeWidth={1} />)}
        <path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#lf)" opacity={draw} />
        <path d={d} fill="none" stroke={x.c.accent} strokeWidth={x.u * 0.7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={total} strokeDashoffset={total * (1 - draw)} />
        <circle cx={end[0]} cy={end[1]} r={x.u * (1.1 + x.pulse * 0.5)} fill={x.c.accent} />
        <circle cx={end[0]} cy={end[1]} r={x.u * 2.6} fill={x.c.accent} opacity={0.2 + x.pulse * 0.2} />
      </svg>
      <Sub x={x} text={x.scene.subtitle} delay={20} />
    </Center>
  );
}

export function Countdown(x: Ctx) {
  const nums = ["3", "2", "1"];
  const per = Math.max(5, Math.floor((x.len * 0.7) / 3));
  const i = Math.floor(x.frame / per);
  const local = x.frame - i * per;
  if (i < 3) {
    const s = spring({ frame: local, fps: x.fps, config: { damping: 10, stiffness: 260, mass: 0.5 } });
    return (
      <Center>
        <div style={{ fontFamily: x.family, fontWeight: 800, fontSize: x.u * (x.vertical ? 50 : 42), color: i === 2 ? x.c.accent : x.c.fg, lineHeight: 1, transform: `scale(${2 - s})`, opacity: lin(local, per - 3, per, 1, 0.2) }}>
          {nums[i]}
        </div>
      </Center>
    );
  }
  const { upper, lines, size } = titleBlock(x, x.scene.title ?? "Now live", x.vertical ? 12 : 20, x.u * (x.vertical ? 15 : 12));
  return (
    <Center>
      <Words x={{ ...x, frame: x.frame - 3 * per }} text={upper} lines={lines} size={size} color={x.c.fg} accentLast />
    </Center>
  );
}

export function FeatureCard(x: Ctx) {
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 17, stiffness: 150 } });
  const tilt = (1 - s) * 18 + Math.sin(x.frame / 30) * 1.5;
  const idx = x.scene.items?.[0];
  return (
    <Center>
      <div style={{ transform: `perspective(1600px) rotateX(${tilt}deg) translateY(${(1 - s) * x.u * 16}px)`, opacity: Math.min(1, s * 1.4) }}>
        <Glass x={x} style={{ padding: `${x.u * 5}px ${x.u * 5}px`, width: x.vertical ? x.w * 0.82 : x.w * 0.56, display: "flex", flexDirection: "column", gap: x.u * 2.2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: x.u * 2 }}>
            <div style={{ width: x.u * 8, height: x.u * 8, borderRadius: x.u * 2.2, background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})`, display: "flex", alignItems: "center", justifyContent: "center",
              fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * 3.6, color: "#fff", transform: `scale(${1 + x.pulse * 0.06})` }}>
              {idx ?? "✦"}
            </div>
            <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * 2.4, color: x.c.accent, letterSpacing: "0.14em", textTransform: "uppercase" }}>{x.scene.subtitle ? chrome(x).feature : ""}</div>
          </div>
          <Words x={x} text={x.scene.title ?? ""} size={x.u * (x.vertical ? 7.6 : 5.6)} color={x.c.fg} align="left" delay={6} lines={wrapLines(x.scene.title ?? "", x.vertical ? 16 : 22)} />
          {x.scene.subtitle ? (
            <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * (x.vertical ? 3.6 : 2.6), color: x.c.muted, lineHeight: 1.35, opacity: lin(x.frame, 14, 24, 0, 1) }}>{x.scene.subtitle}</div>
          ) : null}
        </Glass>
      </div>
    </Center>
  );
}

export function FeatureGrid(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 6);
  const cols = x.vertical ? (items.length > 3 ? 2 : 1) : items.length <= 4 ? 2 : 3;
  const cw = (x.w * (x.vertical ? 0.86 : 0.78)) / cols - x.u * 2;
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.4 : 5)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: x.u * 2, width: x.w * (x.vertical ? 0.9 : 0.82) }}>
        {items.map((it, i) => {
          const s = spring({ frame: x.frame - 6 - i * 3, fps: x.fps, config: { damping: 15, stiffness: 170 } });
          return (
            <Glass key={i} x={x} style={{ width: cw, padding: `${x.u * 2.6}px ${x.u * 2.6}px`, transform: `translateY(${(1 - s) * x.u * 10}px) scale(${0.9 + 0.1 * s})`, opacity: Math.min(1, s * 1.5), display: "flex", alignItems: "center", gap: x.u * 1.8 }}>
              <div style={{ width: x.u * 4.4, height: x.u * 4.4, borderRadius: x.u * 1.2, flexShrink: 0, background: i % 2 ? x.c.accent2 : x.c.accent, opacity: 0.95 }} />
              <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.4 : 2.6), color: x.c.fg, lineHeight: 1.2 }}>{it}</div>
            </Glass>
          );
        })}
      </div>
    </Center>
  );
}

export function Checklist(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 6);
  const per = Math.max(4, Math.floor((x.len * 0.7) / Math.max(1, items.length)));
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.4 : 5)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: x.u * 2.2 }}>
        {items.map((it, i) => {
          const f = x.frame - 6 - i * per;
          const o = lin(f, 0, 6, 0, 1, outCubic);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: x.u * 2.4, opacity: o, transform: `translateX(${(1 - o) * x.u * 6}px)` }}>
              <Check size={x.u * (x.vertical ? 6 : 4.6)} color={x.c.accent} draw={lin(f, 2, 10, 0, 1, outCubic)} />
              <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 4.6 : 3.6), color: x.c.fg }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Center>
  );
}

export function Comparison(x: Ctx) {
  const items = x.scene.items ?? [];
  const half = Math.ceil(items.length / 2);
  const before = items.slice(0, half), after = items.slice(half);
  const col = (label: string, list: string[], good: boolean, delay: number) => {
    const s = spring({ frame: x.frame - delay, fps: x.fps, config: { damping: 16, stiffness: 160 } });
    return (
      <Glass x={x} style={{ flex: 1, padding: x.u * 3, opacity: Math.min(1, s * 1.4) * (good ? 1 : 0.8), transform: `translateY(${(1 - s) * x.u * 8}px)`,
        border: good ? `1.5px solid ${hexA(x.c.accent, 0.7)}` : undefined, boxShadow: good ? `0 0 ${x.u * 6}px ${hexA(x.c.accent, 0.25)}` : undefined }}>
        <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * 3, color: good ? x.c.accent : x.c.muted, marginBottom: x.u * 2, letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</div>
        {list.map((it, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: x.u * 1.4, marginTop: x.u * 1.4 }}>
            {good ? <Check size={x.u * 3.6} color={x.c.accent} draw={lin(x.frame, delay + 6 + i * 3, delay + 12 + i * 3, 0, 1)} /> : <Cross size={x.u * 3.6} color={x.c.muted} draw={lin(x.frame, delay + 4 + i * 3, delay + 10 + i * 3, 0, 1)} />}
            <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3.2 : 2.5), color: good ? x.c.fg : x.c.muted, textDecoration: good ? undefined : "line-through" }}>{it}</div>
          </div>
        ))}
      </Glass>
    );
  };
  const [l, r] = (x.scene.subtitle ?? "Before|After").split("|");
  return (
    <Center gap={x.u * 3.5}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.8)} color={x.c.fg} /> : null}
      <div style={{ display: "flex", flexDirection: x.vertical ? "column" : "row", gap: x.u * 2.4, width: x.w * (x.vertical ? 0.86 : 0.78) }}>
        {col(l ?? "Before", before, false, 4)}
        {col(r ?? "After", after, true, 12)}
      </div>
    </Center>
  );
}

export function TimelineSteps(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 5);
  const per = Math.max(5, Math.floor((x.len * 0.7) / Math.max(1, items.length)));
  const line = lin(x.frame, 4, 4 + per * items.length, 0, 1, inOut);
  return (
    <Center gap={x.u * 4}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.2 : 4.8)} color={x.c.fg} /> : null}
      <div style={{ position: "relative", display: "flex", flexDirection: x.vertical ? "column" : "row", gap: x.u * (x.vertical ? 3.2 : 2), alignItems: x.vertical ? "flex-start" : "flex-start" }}>
        <div style={{ position: "absolute", background: x.c.accent, opacity: 0.6,
          ...(x.vertical ? { left: x.u * 3, top: x.u * 3, width: x.u * 0.4, height: `calc(${line * 100}% - ${x.u * 6}px)` } : { top: x.u * 3, left: x.u * 3, height: x.u * 0.4, width: `calc(${line * 100}% - ${x.u * 6}px)` }) }} />
        {items.map((it, i) => {
          const s = spring({ frame: x.frame - 4 - i * per, fps: x.fps, config: { damping: 13, stiffness: 200 } });
          return (
            <div key={i} style={{ display: "flex", flexDirection: x.vertical ? "row" : "column", alignItems: x.vertical ? "center" : "flex-start", gap: x.u * 1.6, width: x.vertical ? x.w * 0.8 : (x.w * 0.8) / items.length, opacity: Math.min(1, s * 1.4) }}>
              <div style={{ width: x.u * 6, height: x.u * 6, borderRadius: "50%", background: x.c.bg, border: `${x.u * 0.4}px solid ${x.c.accent}`, display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * 2.6, color: x.c.accent, transform: `scale(${s})`, zIndex: 1, flexShrink: 0 }}>
                {i + 1}
              </div>
              <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.8 : 2.6), color: x.c.fg, lineHeight: 1.2 }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Center>
  );
}

export function ProblemCross(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 4);
  const per = Math.max(5, Math.floor((x.len * 0.75) / Math.max(1, items.length)));
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 7.4 : 6.2)} color={x.c.fg} /> : null}
      {items.map((it, i) => {
        const f = x.frame - 6 - i * per;
        const o = lin(f, 0, 5, 0, 1, outCubic);
        const strike = lin(f, Math.floor(per * 0.55), Math.floor(per * 0.55) + 5, 0, 1, outExpo);
        return (
          <div key={i} style={{ position: "relative", opacity: o * (1 - 0.45 * strike), transform: `scale(${0.92 + 0.08 * o})` }}>
            <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 5.6 : 4.8), color: x.c.fg, padding: `0 ${x.u}px` }}>{it}</div>
            <div style={{ position: "absolute", left: 0, top: "52%", height: x.u * 0.6, width: `${strike * 100}%`, background: x.c.accent, transform: "rotate(-2deg)", borderRadius: x.u }} />
          </div>
        );
      })}
    </Center>
  );
}

/** A made-up product dashboard in the brand's colours: sidebar, KPI tiles, a growing bar chart and a line. */
export function Dashboard({ x, f, width, height }: { x: Ctx; f: number; width: number; height: number }) {
  const k = width / 100;
  const light = x.spec.look.theme === "light";
  const panel = light ? "#FFFFFF" : "#12131A";
  const line = hexA(x.c.fg, 0.08);
  const kpis = (x.scene.items?.length ? x.scene.items : ["Revenue", "Users", "Growth"]).slice(0, 3);
  const vals = x.scene.values?.length ? x.scene.values : [48210, 12940, 38];
  const bars = [34, 52, 41, 66, 58, 79, 72, 94];
  return (
    <div style={{ width, height, background: light ? "#F5F6FA" : "#0B0C11", borderRadius: k * 1.6, overflow: "hidden", display: "flex", border: `1px solid ${line}` }}>
      <div style={{ width: width * 0.2, background: panel, borderRight: `1px solid ${line}`, padding: k * 2, display: "flex", flexDirection: "column", gap: k * 1.6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: k * 1 }}>
          <div style={{ width: k * 3, height: k * 3, borderRadius: k * 0.8, background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})` }} />
          <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: k * 1.8, color: x.c.fg }}>{x.spec.brand.name}</div>
        </div>
        {chrome(x).nav.map((n, i) => (
          <div key={n} style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: k * 1.4, color: i === 0 ? x.c.accent : x.c.muted, padding: `${k * 0.7}px ${k}px`, borderRadius: k * 0.6, background: i === 0 ? hexA(x.c.accent, 0.12) : undefined }}>{n}</div>
        ))}
      </div>
      <div style={{ flex: 1, padding: k * 2.4, display: "flex", flexDirection: "column", gap: k * 2 }}>
        <div style={{ display: "flex", gap: k * 1.6 }}>
          {kpis.map((label, i) => {
            const p = settle(lin(f, 4 + i * 3, 30 + i * 3, 0, 1, outExpo));
            const v = vals[i] ?? 0;
            return (
              <div key={i} style={{ flex: 1, background: panel, borderRadius: k * 1.2, padding: k * 1.6, border: `1px solid ${line}` }}>
                <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: k * 1.2, color: x.c.muted }}>{label}</div>
                <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: k * 2.6, color: x.c.fg, fontVariantNumeric: "tabular-nums" }}>{i === 2 ? `+${Math.round(v * p)}%` : fmt(Math.round(v * p), 0)}</div>
                <div style={{ height: k * 0.5, marginTop: k * 0.8, borderRadius: k, background: hexA(x.c.fg, 0.08) }}>
                  <div style={{ height: "100%", width: `${40 + 18 * (i + 1) * p}%`, borderRadius: k, background: i === 2 ? x.c.accent2 : x.c.accent }} />
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ flex: 1, background: panel, borderRadius: k * 1.2, border: `1px solid ${line}`, padding: k * 2, display: "flex", alignItems: "flex-end", gap: k * 1.4 }}>
          {bars.map((b, i) => {
            const g = lin(f, 8 + i * 2, 26 + i * 2, 0, 1, outExpo);
            return <div key={i} style={{ flex: 1, height: `${b * g}%`, borderRadius: `${k * 0.6}px ${k * 0.6}px 0 0`, background: i === bars.length - 1 ? `linear-gradient(180deg, ${x.c.accent}, ${x.c.accent2})` : hexA(x.c.accent, 0.28) }} />;
          })}
        </div>
      </div>
    </div>
  );
}

export function UiZoom(x: Ctx) {
  const W = x.vertical ? x.w * 1.5 : x.w * 0.86;
  const H = W * 0.62;
  const p = lin(x.frame, 0, x.len, 0, 1, inOut);
  const zoom = 1 + 0.6 * lin(x.frame, x.len * 0.25, x.len * 0.75, 0, 1, inOut);
  const px = (x.vertical ? -0.22 : 0.18) * W * p;
  const ring = lin(x.frame, x.len * 0.45, x.len * 0.6, 0, 1, outExpo);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `perspective(1800px) rotateX(${lin(x.frame, 0, 14, 22, 8, outCubic)}deg) scale(${zoom}) translateX(${px}px)`, transformOrigin: "60% 55%" }}>
        {x.scene.image ? (
          <Img src={x.scene.image} style={{ width: W, borderRadius: W * 0.016, boxShadow: `0 ${x.u * 4}px ${x.u * 12}px rgba(0,0,0,0.5)` }} />
        ) : (
          <Dashboard x={x} f={x.frame} width={W} height={H} />
        )}
      </div>
      <div style={{ position: "absolute", left: "50%", top: "52%", width: x.u * 22, height: x.u * 22, marginLeft: -x.u * 11, marginTop: -x.u * 11, borderRadius: "50%",
        border: `${x.u * 0.45}px solid ${x.c.accent}`, opacity: ring * (1 - lin(x.frame, x.len - 6, x.len, 0, 1)), transform: `scale(${1.6 - 0.6 * ring + x.pulse * 0.04})`, boxShadow: `0 0 ${x.u * 4}px ${hexA(x.c.accent, 0.6)}` }} />
      {x.scene.title ? (
        <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: x.h * (x.vertical ? 0.14 : 0.08) }}>
          <Glass x={x} style={{ padding: `${x.u * 1.6}px ${x.u * 3.2}px`, background: hexA(x.c.bg, 0.86), opacity: lin(x.frame, 8, 16, 0, 1) }}>
            <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * (x.vertical ? 4.4 : 3.2), color: x.c.fg }}>{x.scene.title}</div>
          </Glass>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
}

export function UiDashboard(x: Ctx) {
  const W = x.vertical ? x.w * 0.92 : x.w * 0.8;
  const H = x.vertical ? x.h * 0.42 : x.h * 0.66;
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 18, stiffness: 120 } });
  return (
    <Center gap={x.u * 3.5}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6.2 : 4.4)} color={x.c.fg} /> : null}
      <div style={{ transform: `perspective(2000px) rotateX(${(1 - s) * 30 + 6}deg) rotateY(${Math.sin(x.frame / 45) * 4}deg) translateY(${(1 - s) * x.u * 20}px)`, opacity: Math.min(1, s * 1.6),
        boxShadow: `0 ${x.u * 5}px ${x.u * 14}px rgba(0,0,0,0.45), 0 0 ${x.u * 8}px ${hexA(x.c.accent, 0.18)}`, borderRadius: x.u * 1.6 }}>
        <Dashboard x={x} f={x.frame} width={W} height={H} />
      </div>
    </Center>
  );
}

export function BrowserMockup(x: Ctx) {
  const W = x.vertical ? x.w * 0.92 : x.w * 0.74;
  const H = W * (x.vertical ? 1.1 : 0.58);
  const domain = x.spec.brand.domain ?? `${x.spec.brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com`;
  const typed = domain.slice(0, Math.floor(lin(x.frame, 2, 16, 0, domain.length)));
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 18, stiffness: 140 } });
  const k = W / 100;
  const light = x.spec.look.theme === "light";
  return (
    <Center>
      <div style={{ width: W, height: H, borderRadius: k * 1.6, overflow: "hidden", background: light ? "#FFFFFF" : "#0E0F15", border: `1px solid ${hexA(x.c.fg, 0.12)}`,
        transform: `translateY(${(1 - s) * x.u * 14}px) scale(${0.94 + 0.06 * s})`, boxShadow: `0 ${x.u * 4}px ${x.u * 14}px rgba(0,0,0,0.5)` }}>
        <div style={{ height: k * 5, display: "flex", alignItems: "center", gap: k * 0.9, padding: `0 ${k * 1.8}px`, background: hexA(x.c.fg, 0.05), borderBottom: `1px solid ${hexA(x.c.fg, 0.08)}` }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((cc) => <div key={cc} style={{ width: k * 1.2, height: k * 1.2, borderRadius: "50%", background: cc }} />)}
          <div style={{ marginLeft: k * 2, flex: 1, height: k * 3, borderRadius: k * 1.5, background: hexA(x.c.fg, 0.07), display: "flex", alignItems: "center", padding: `0 ${k * 1.6}px`, fontFamily: fonts.inter, fontSize: k * 1.5, color: x.c.muted }}>
            🔒&nbsp;{typed}
          </div>
        </div>
        {x.scene.image ? (
          <Img src={x.scene.image} style={{ width: "100%", height: H - k * 5, objectFit: "cover", objectPosition: `50% ${lin(x.frame, 10, x.len, 0, 100, inOut)}%` }} />
        ) : (
          <div style={{ height: H - k * 5, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: k * 3, padding: k * 5,
            background: `radial-gradient(circle at 50% 0%, ${hexA(x.c.accent, 0.25)}, transparent 60%)` }}>
            <Words x={{ ...x, frame: x.frame - 12 }} text={x.scene.title ?? x.spec.brand.tagline ?? x.spec.brand.name} size={k * (x.vertical ? 7 : 5)} color={x.c.fg}
              lines={wrapLines(x.scene.title ?? x.spec.brand.tagline ?? x.spec.brand.name, x.vertical ? 14 : 24)} />
            <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: k * (x.vertical ? 2.8 : 1.8), color: x.c.muted, opacity: lin(x.frame, 22, 30, 0, 1), textAlign: "center" }}>{x.scene.subtitle ?? ""}</div>
            <div style={{ padding: `${k * 1.4}px ${k * 3.2}px`, borderRadius: k * 4, background: x.c.accent, fontFamily: fonts.inter, fontWeight: 700, fontSize: k * (x.vertical ? 2.8 : 1.8), color: "#fff",
              opacity: lin(x.frame, 26, 32, 0, 1), transform: `scale(${1 + x.pulse * 0.03})` }}>
              Get started
            </div>
          </div>
        )}
      </div>
    </Center>
  );
}

export function PhoneMockup(x: Ctx) {
  const H = x.h * (x.vertical ? 0.66 : 0.8);
  const W = H * 0.49;
  const k = W / 100;
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 16, stiffness: 120 } });
  const scroll = lin(x.frame, 12, x.len, 0, H * 0.35, inOut);
  const cards = (x.scene.items?.length ? x.scene.items : ["Today", "Highlights", "For you", "Trending", "Saved"]).slice(0, 6);
  const light = x.spec.look.theme === "light";
  const phone = (
    <div style={{ width: W, height: H, borderRadius: k * 13, padding: k * 2.6, background: "#0A0A0C", boxShadow: `0 ${x.u * 4}px ${x.u * 14}px rgba(0,0,0,0.55), 0 0 0 ${k * 0.6}px ${hexA(x.c.fg, 0.18)}`,
      transform: `perspective(1600px) rotateY(${(1 - s) * -35 + Math.sin(x.frame / 35) * 5}deg) rotateZ(${(1 - s) * 8}deg) translateY(${(1 - s) * x.u * 18}px)` }}>
      <div style={{ width: "100%", height: "100%", borderRadius: k * 10.5, overflow: "hidden", background: light ? "#F6F7FB" : "#101119", position: "relative" }}>
        {x.scene.image ? (
          <Img src={x.scene.image} style={{ width: "100%", position: "absolute", top: -scroll }} />
        ) : (
          <div style={{ position: "absolute", top: -scroll, left: 0, right: 0, padding: k * 6, display: "flex", flexDirection: "column", gap: k * 4 }}>
            <div style={{ height: k * 8 }} />
            <div style={{ display: "flex", alignItems: "center", gap: k * 3 }}>
              <div style={{ width: k * 12, height: k * 12, borderRadius: k * 3.5, background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})` }} />
              <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: k * 7, color: x.c.fg }}>{x.spec.brand.name}</div>
            </div>
            {cards.map((cd, i) => (
              <div key={i} style={{ borderRadius: k * 5, padding: k * 5, background: i === 0 ? `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})` : hexA(x.c.fg, 0.07), height: k * (i === 0 ? 44 : 26),
                display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div style={{ fontFamily: fonts.inter, fontWeight: 800, fontSize: k * 6, color: i === 0 ? "#fff" : x.c.fg }}>{cd}</div>
                <div style={{ height: k * 2.4, width: "60%", marginTop: k * 2, borderRadius: k, background: i === 0 ? "rgba(255,255,255,0.5)" : hexA(x.c.fg, 0.12) }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
  if (x.vertical || !x.scene.title) {
    return (
      <Center gap={x.u * 3}>
        {x.scene.title && x.vertical ? <Words x={x} text={x.scene.title} size={x.u * 6} color={x.c.fg} /> : null}
        {phone}
      </Center>
    );
  }
  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: x.w * 0.06 }}>
      <div style={{ width: x.w * 0.38 }}>
        <Words x={x} text={x.scene.title} size={x.u * 7.5} color={x.c.fg} align="left" lines={wrapLines(x.scene.title, 14)} accentLast />
        <div style={{ marginTop: x.u * 2.5, fontFamily: fonts.inter, fontWeight: 500, fontSize: x.u * 2.8, color: x.c.muted, opacity: lin(x.frame, 14, 24, 0, 1), lineHeight: 1.35 }}>{x.scene.subtitle ?? ""}</div>
      </div>
      {phone}
    </AbsoluteFill>
  );
}

export function ChatBubbles(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 6);
  const per = Math.max(5, Math.floor((x.len * 0.75) / Math.max(1, items.length)));
  const W = x.vertical ? x.w * 0.86 : x.w * 0.56;
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.6)} color={x.c.fg} /> : null}
      <div style={{ width: W, display: "flex", flexDirection: "column", gap: x.u * 1.6 }}>
        {items.map((it, i) => {
          const mine = i % 2 === 1;
          const f = x.frame - 4 - i * per;
          const s = spring({ frame: f, fps: x.fps, config: { damping: 14, stiffness: 220, mass: 0.6 } });
          const typing = f > -per * 0.5 && f < 0 && mine;
          if (f < 0 && !typing) return null;
          return (
            <div key={i} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", transform: `scale(${typing ? 1 : s})`, transformOrigin: mine ? "100% 100%" : "0% 100%",
              padding: `${x.u * 1.6}px ${x.u * 2.4}px`, borderRadius: x.u * 3, fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3.4 : 2.6), lineHeight: 1.3,
              background: mine ? `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})` : hexA(x.c.fg, 0.1), color: mine ? "#fff" : x.c.fg,
              borderBottomRightRadius: mine ? x.u * 0.8 : undefined, borderBottomLeftRadius: mine ? undefined : x.u * 0.8 }}>
              {typing ? "•••".slice(0, 1 + (Math.floor(x.frame / 4) % 3)) : it}
            </div>
          );
        })}
      </div>
    </Center>
  );
}

export function Terminal(x: Ctx) {
  const items = (x.scene.items ?? []).slice(0, 7);
  const W = x.vertical ? x.w * 0.9 : x.w * 0.66;
  const perChar = 0.7;
  // how much of each line is typed by this frame (computed before render: the same budget, line by line)
  const typed: (string | null)[] = [];
  for (let i = 0, budget = Math.max(0, x.frame - 6) / perChar; i < items.length; i++) {
    typed.push(budget <= 0 ? null : items[i].slice(0, Math.floor(budget)));
    budget -= items[i].length + 6;
  }
  const k = W / 100;
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 18, stiffness: 150 } });
  return (
    <Center gap={x.u * 3}>
      {x.scene.title ? <Words x={x} text={x.scene.title} size={x.u * (x.vertical ? 6 : 4.4)} color={x.c.fg} /> : null}
      <div style={{ width: W, borderRadius: k * 1.6, overflow: "hidden", background: "#0B0C10", border: `1px solid ${hexA("#FFFFFF", 0.1)}`, boxShadow: `0 ${x.u * 3}px ${x.u * 10}px rgba(0,0,0,0.5)`, transform: `scale(${0.94 + 0.06 * s})`, opacity: Math.min(1, s * 1.5) }}>
        <div style={{ height: k * 4.6, display: "flex", alignItems: "center", gap: k * 0.9, padding: `0 ${k * 1.8}px`, background: "#16171D" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((cc) => <div key={cc} style={{ width: k * 1.1, height: k * 1.1, borderRadius: "50%", background: cc }} />)}
        </div>
        <div style={{ padding: k * 2.6, fontFamily: fonts.mono, fontWeight: 500, fontSize: k * (x.vertical ? 5 : 2.8), lineHeight: 1.6, minHeight: k * 22 }}>
          {items.map((it, i) => {
            const shown = typed[i];
            if (shown === null) return null;
            const cmd = i === 0 || it.startsWith("$");
            const text = shown.replace(/^\$\s?/, "");
            return (
              <div key={i} style={{ color: cmd ? "#E8E8EE" : i === items.length - 1 ? x.c.accent : "#9AA0B4" }}>
                {cmd ? <span style={{ color: x.c.accent }}>$ </span> : null}
                {text}
              </div>
            );
          })}
          <span style={{ display: "inline-block", width: k * 1.3, height: k * 2.6, background: Math.floor(x.frame / 8) % 2 ? x.c.accent : "transparent", verticalAlign: "middle" }} />
        </div>
      </div>
    </Center>
  );
}

export function LogoBuild(x: Ctx) {
  const size = x.u * (x.vertical ? 26 : 22);
  const ring = lin(x.frame, 0, 18, 0, 1, inOut);
  const build = spring({ frame: x.frame - 8, fps: x.fps, config: { damping: 12, stiffness: 160 } });
  const name = x.spec.brand.name;
  const nameSize = fitSize([name], x.w * 0.8, x.u * (x.vertical ? 12 : 10), 0.62);
  const circ = Math.PI * size * 1.3;
  if (logoIsWordmark(x)) {
    // A wordmark logo: the glow, then the logo itself grows in (it already says the name).
    return (
      <Center gap={x.u * 3}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", width: size * 2.4, height: size * 2.4, borderRadius: "50%", background: `radial-gradient(circle, ${hexA(x.c.accent, 0.3 * x.spec.look.glow + x.pulse * 0.1)}, transparent 65%)` }} />
          <Mark x={x} size={size * 1.25} build={build} maxW={x.w * 0.78} />
        </div>
        <Sub x={x} text={x.scene.subtitle ?? x.spec.brand.tagline} delay={22} />
      </Center>
    );
  }
  return (
    <Center gap={x.u * 3}>
      <div style={{ position: "relative", width: size * 1.4, height: size * 1.4, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={size * 1.4} height={size * 1.4} style={{ position: "absolute", inset: 0, transform: `rotate(${-90 + x.frame * 1.5}deg)` }}>
          <circle cx={size * 0.7} cy={size * 0.7} r={size * 0.65} fill="none" stroke={x.c.accent} strokeWidth={x.u * 0.5} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - ring)} opacity={1 - lin(x.frame, 26, 40, 0, 0.7)} />
        </svg>
        <div style={{ position: "absolute", width: size * 1.6, height: size * 1.6, borderRadius: "50%", background: `radial-gradient(circle, ${hexA(x.c.accent, 0.35 * x.spec.look.glow + x.pulse * 0.1)}, transparent 65%)` }} />
        <Mark x={x} size={size} build={build} />
      </div>
      <div style={{ display: "flex" }}>
        {glyphs(name).map((ch, i) => {
          const o = lin(x.frame, 14 + i * 1.2, 22 + i * 1.2, 0, 1, outCubic);
          return <span key={i} style={{ whiteSpace: "pre", fontFamily: nameFamily(x), fontWeight: 800, fontSize: nameSize, color: x.c.fg, opacity: o, transform: `translateY(${(1 - o) * nameSize * 0.4}px)`, display: "inline-block", letterSpacing: "-0.02em" }}>{ch}</span>;
        })}
      </div>
      <Sub x={x} text={x.scene.subtitle ?? x.spec.brand.tagline} delay={26} />
    </Center>
  );
}

export function LogoEnd(x: Ctx) {
  const size = x.u * (x.vertical ? 18 : 15);
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 15, stiffness: 140 } });
  const name = x.spec.brand.name;
  const nameSize = fitSize([name], x.w * 0.8, x.u * (x.vertical ? 10 : 8), 0.62);
  const out = lin(x.frame, x.len - 10, x.len, 1, 0);
  return (
    <Center gap={x.u * 2.4}>
      <div style={{ opacity: out, transform: `scale(${0.85 + 0.15 * s})`, display: "flex", flexDirection: "column", alignItems: "center", gap: x.u * 2.4 }}>
        <Mark x={x} size={logoIsWordmark(x) ? size * 1.3 : size} build={s} maxW={x.w * 0.72} />
        {logoIsWordmark(x) ? null : <div style={{ fontFamily: nameFamily(x), fontWeight: 800, fontSize: nameSize, color: x.c.fg, letterSpacing: "-0.02em", textShadow: `0 0 ${Math.min(nameSize * 0.15, x.u * 3)}px ${hexA(x.c.accent, 0.35 + x.pulse * 0.15)}` }}>{name}</div>}
        <Sub x={x} text={x.scene.subtitle ?? x.spec.brand.tagline} delay={8} />
        {x.spec.brand.domain ? <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.4 : 2.6), color: x.c.accent, opacity: lin(x.frame, 14, 22, 0, 1), letterSpacing: "0.04em" }}>{x.spec.brand.domain}</div> : null}
      </div>
    </Center>
  );
}

export function Testimonial(x: Ctx) {
  const quote = x.scene.title ?? "";
  const lines = wrapLines(`“${quote}”`, x.vertical ? 20 : 34);
  const size = fitSize(lines, x.w * 0.84, x.u * (x.vertical ? 6.4 : 5), 0.55);
  return (
    <Center gap={x.u * 3}>
      <div style={{ display: "flex", gap: x.u * 0.8 }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const s = spring({ frame: x.frame - i * 2, fps: x.fps, config: { damping: 10, stiffness: 260, mass: 0.5 } });
          return <svg key={i} width={x.u * 5} height={x.u * 5} viewBox="0 0 24 24" style={{ transform: `scale(${s})` }}><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6-4.9-4.6 6.6-.8z" fill={x.c.accent} /></svg>;
        })}
      </div>
      <Words x={x} text={lines.join(" ")} lines={lines} size={size} color={x.c.fg} weight={700} delay={8} stagger={1.6} />
      {x.scene.subtitle ? (
        <div style={{ display: "flex", alignItems: "center", gap: x.u * 1.6, opacity: lin(x.frame, 22, 30, 0, 1) }}>
          <div style={{ width: x.u * 6, height: x.u * 6, borderRadius: "50%", background: `linear-gradient(135deg, ${x.c.accent2}, ${x.c.accent})`, display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * 2.6, color: "#fff" }}>
            {x.scene.subtitle.trim()[0]?.toUpperCase() ?? "•"}
          </div>
          <div style={{ fontFamily: fonts.inter, fontWeight: 600, fontSize: x.u * (x.vertical ? 3.4 : 2.6), color: x.c.muted }}>{x.scene.subtitle}</div>
        </div>
      ) : null}
    </Center>
  );
}

export function BadgeBurst(x: Ctx) {
  const R = x.u * (x.vertical ? 30 : 26);
  const s = spring({ frame: x.frame, fps: x.fps, config: { damping: 9, stiffness: 220, mass: 0.6 } });
  const ring = (x.scene.subtitle ?? `${x.spec.brand.name} • ${x.spec.brand.name} • `).toUpperCase();
  const ringText = ring.repeat(Math.max(1, Math.ceil(60 / ring.length))).slice(0, 60);
  const title = (x.scene.title ?? "New").toUpperCase();
  const size = fitSize(wrapLines(title, 10), R * 1.3, R * 0.36, 0.6);
  return (
    <Center>
      <div style={{ position: "relative", width: R * 2.2, height: R * 2.2, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${s}) rotate(${(1 - s) * -40}deg)` }}>
        {Array.from({ length: 16 }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: x.u * 0.5, height: R * (0.25 + 0.12 * ((i * 7) % 3)) * lin(x.frame, 2, 12, 0, 1, outExpo),
            background: i % 2 ? x.c.accent2 : x.c.accent, transformOrigin: "50% 0%", transform: `rotate(${i * 22.5}deg) translateY(${R * 1.05}px)`, borderRadius: x.u, opacity: 1 - lin(x.frame, 14, 26, 0, 1) }} />
        ))}
        <div style={{ width: R * 1.8, height: R * 1.8, borderRadius: "50%", background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})`, display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: `0 0 ${x.u * 8}px ${hexA(x.c.accent, 0.5 + x.pulse * 0.2)}` }}>
          <div style={{ fontFamily: x.family, fontWeight: 800, fontSize: size, color: "#fff", textAlign: "center", lineHeight: 0.95 }}>{wrapLines(title, 10).map((l) => <div key={l}>{l}</div>)}</div>
        </div>
        <svg width={R * 2.2} height={R * 2.2} viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, transform: `rotate(${x.frame * 1.2}deg)` }}>
          <defs><path id="ringpath" d="M100,100 m-88,0 a88,88 0 1,1 176,0 a88,88 0 1,1 -176,0" /></defs>
          <text fill={x.c.fg} fontFamily={fonts.inter} fontWeight={800} fontSize={10.5} letterSpacing={2.5}><textPath href="#ringpath">{ringText}</textPath></text>
        </svg>
      </div>
    </Center>
  );
}

export function Cta(x: Ctx) {
  const { upper, lines, size } = titleBlock(x, x.scene.title ?? `Try ${x.spec.brand.name}`, x.vertical ? 12 : 22, x.u * (x.vertical ? 12 : 9.5));
  const b = spring({ frame: x.frame - 12, fps: x.fps, config: { damping: 12, stiffness: 200 } });
  const shine = lin(x.frame, 22, 40, -40, 140);
  const cursor = lin(x.frame, 24, 38, 0, 1, inOut);
  const click = x.frame >= 38 && x.frame < 44 ? 0.94 : 1;
  const label = x.scene.items?.[0] ?? "Get started free";
  const domain = x.spec.brand.domain;
  return (
    <Center gap={x.u * 3.4}>
      <Words x={x} text={upper} lines={lines} size={size} color={x.c.fg} accentLast />
      <div style={{ position: "relative", transform: `scale(${b * click + x.pulse * 0.015})`, opacity: Math.min(1, b * 1.5) }}>
        <div style={{ position: "relative", overflow: "hidden", padding: `${x.u * 2.4}px ${x.u * 6}px`, borderRadius: x.u * 6, background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})`,
          fontFamily: fonts.inter, fontWeight: 800, fontSize: x.u * (x.vertical ? 4.4 : 3.4), color: "#fff", boxShadow: `0 ${x.u * 2}px ${x.u * 8}px ${hexA(x.c.accent, 0.5)}` }}>
          {label}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${shine}%`, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.45), transparent)", transform: "skewX(-20deg)" }} />
        </div>
        <svg width={x.u * 6} height={x.u * 6} viewBox="0 0 24 24" style={{ position: "absolute", right: -x.u * 3 + (1 - cursor) * x.u * 20, bottom: -x.u * 4 - (1 - cursor) * x.u * 14, opacity: cursor > 0 ? 1 : 0 }}>
          <path d="M5 3l14 8-6 1.5L10 19z" fill="#fff" stroke="#000" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      </div>
      {domain ? <div style={{ fontFamily: fonts.inter, fontWeight: 700, fontSize: x.u * (x.vertical ? 3.6 : 2.6), color: x.c.muted, opacity: lin(x.frame, 18, 26, 0, 1), letterSpacing: "0.05em" }}>{domain}</div> : null}
    </Center>
  );
}

