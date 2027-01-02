import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile } from "remotion";
import { fonts } from "./fonts";
import type { LaunchScene, LaunchSpec } from "./types";

/** Shared pieces of the launch templates: maths, the scene context, type and cards. */

// ── shared maths ──────────────────────────────────────────────────────────────

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const lin = (f: number, a: number, b: number, x: number, y: number, easing?: (n: number) => number) =>
  interpolate(f, [a, b], [x, y], { ...clamp, ...(easing ? { easing } : {}) });
export const outCubic = Easing.out(Easing.cubic);
export const outExpo = Easing.out(Easing.exp);
export const inOut = Easing.inOut(Easing.cubic);

/** Words in lines of at most `max` characters (a word longer than that gets its own line). */
export function wrapLines(text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  // No widows: when the last line is much shorter than the rest, re-wrap to the narrowest width that keeps the count.
  if (lines.length > 1 && lines[lines.length - 1].length < max * 0.5) {
    const n = lines.length;
    for (let m = Math.ceil(text.length / n); m <= max; m++) {
      const again = wrapGreedy(text, m);
      if (again.length === n) return again;
    }
  }
  return lines;
}

function wrapGreedy(text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** An eased 0→1 that lands exactly on 1 (counters must end on their real number). */
export const settle = (p: number) => (p > 0.985 ? 1 : p);

export const RATIO: Record<LaunchSpec["brand"]["font"], number> = { anton: 0.47, inter: 0.6, montserrat: 0.7, archivo: 0.74, serif: 0.5 };

/** A font size that fits the longest line in `width` pixels, capped at `max`. */
export function fitSize(lines: string[], width: number, max: number, ratio: number): number {
  const longest = Math.max(1, ...lines.map((l) => l.length));
  return Math.max(12, Math.min(max, width / (longest * ratio)));
}

export const hexA = (hex: string, alpha: number) => {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
};

// ── the scene's context ───────────────────────────────────────────────────────

export type Ctx = {
  spec: LaunchSpec;
  scene: LaunchScene;
  frame: number; // since the scene began
  len: number; // the scene's length in frames
  fps: number;
  w: number;
  h: number;
  u: number; // 1% of the short side
  vertical: boolean;
  pulse: number; // 1 on a beat, decaying to 0 before the next
  family: string;
  ratio: number;
  c: LaunchSpec["brand"]["colors"];
};

export function beatPulse(spec: LaunchSpec, globalFrame: number, fps: number): number {
  const t = globalFrame / fps - spec.beat0;
  if (t < 0 || !(spec.bpm > 0)) return 0;
  const phase = (t * spec.bpm) / 60;
  return Math.exp(-(phase - Math.floor(phase)) * 7);
}

export const familyOf = (f: LaunchSpec["brand"]["font"], lang?: LaunchSpec["lang"]) => {
  // Arabic and CJK headlines read best in their own face (a Latin display face only lends them its fallback); the
  // brand's display face still sets the Latin words (the name, numbers) through the fallback chain.
  const base = f === "anton" ? fonts.anton : f === "montserrat" ? fonts.montserrat : f === "archivo" ? fonts.archivo : f === "serif" ? fonts.serif : fonts.inter;
  return lang === "ar" ? `${fonts.arabic}, ${base}` : base;
};
/**
 * The pieces a title animates one by one: its letters, except in a script whose letters join (Arabic), where a
 * letter on its own takes the wrong shape; there the whole word moves as one.
 */
export const glyphs = (text: string): string[] => (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text) ? [text] : text.split(""));

/** The few words the templates draw themselves (UI chrome), in the film's language. */
const CHROME: Record<string, { feature: string; nav: [string, string, string, string, string] }> = {
  en: { feature: "Feature", nav: ["Overview", "Projects", "Analytics", "Team", "Settings"] },
  ar: { feature: "ميزة", nav: ["نظرة عامة", "المشاريع", "التحليلات", "الفريق", "الإعدادات"] },
  es: { feature: "Función", nav: ["Resumen", "Proyectos", "Analítica", "Equipo", "Ajustes"] },
  fr: { feature: "Fonction", nav: ["Aperçu", "Projets", "Statistiques", "Équipe", "Réglages"] },
  de: { feature: "Funktion", nav: ["Übersicht", "Projekte", "Analysen", "Team", "Einstellungen"] },
  it: { feature: "Funzione", nav: ["Panoramica", "Progetti", "Analisi", "Team", "Impostazioni"] },
  pt: { feature: "Recurso", nav: ["Visão geral", "Projetos", "Análises", "Equipe", "Configurações"] },
  ru: { feature: "Функция", nav: ["Обзор", "Проекты", "Аналитика", "Команда", "Настройки"] },
  ja: { feature: "機能", nav: ["概要", "プロジェクト", "分析", "チーム", "設定"] },
  ko: { feature: "기능", nav: ["개요", "프로젝트", "분석", "팀", "설정"] },
  zh: { feature: "功能", nav: ["概览", "项目", "分析", "团队", "设置"] },
};
export const chrome = (x: Ctx) => CHROME[x.spec.lang ?? "en"] ?? CHROME.en;

/** Arabic letters join: any letter spacing breaks the word apart. */
export const tracking = (x: Ctx, em: string) => (x.spec.lang === "ar" ? "0" : em);

/** Relative luminance of a #RRGGBB colour, 0–1. */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (!Number.isFinite(n)) return 0;
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

/** The colours for a scene drawn on another background than the film's (kinetic reels flash dark/light/accent). */
export function sceneColors(c: LaunchSpec["brand"]["colors"], bg: "dark" | "light" | "accent" | undefined, theme: "dark" | "light"): LaunchSpec["brand"]["colors"] {
  if (!bg || (bg === "dark" && theme === "dark") || (bg === "light" && theme === "light")) return c;
  if (bg === "light") return { bg: "#F4F4F6", fg: "#0A0A0C", muted: "#5A5C66", accent: c.accent, accent2: c.accent2 };
  if (bg === "dark") return { bg: "#08080A", fg: "#F4F4F6", muted: "#9A9CA8", accent: c.accent, accent2: c.accent2 };
  const ink = luminance(c.accent) > 0.4 ? "#0A0A0C" : "#FFFFFF";
  return { bg: c.accent, fg: ink, muted: ink === "#FFFFFF" ? "rgba(255,255,255,0.75)" : "rgba(10,10,12,0.7)", accent: ink === "#FFFFFF" ? "#0A0A0C" : "#FFFFFF", accent2: c.accent2 };
}

// ── building blocks ───────────────────────────────────────────────────────────

/** Words springing up one after another. */
export function Words({ x, text, size, color, delay = 0, stagger = 2.5, weight = 800, accentLast = false, align = "center", lines }: {
  x: Ctx; text: string; size: number; color: string; delay?: number; stagger?: number; weight?: number; accentLast?: boolean; align?: "center" | "left"; lines?: string[];
}) {
  const rows = lines ?? [text];
  let k = 0;
  const total = text.split(/\s+/).filter(Boolean).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align === "center" ? "center" : "flex-start", gap: size * 0.08 }}>
      {rows.map((row, ri) => (
        <div key={ri} style={{ display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start", columnGap: size * 0.26 }}>
          {row.split(/\s+/).filter(Boolean).map((word, wi) => {
            const i = k++;
            const s = spring({ frame: x.frame - delay - i * stagger, fps: x.fps, config: { damping: 15, stiffness: 190, mass: 0.7 } });
            const last = accentLast && i === total - 1;
            return (
              <span key={wi} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.06 }}>
                <span
                  style={{
                    display: "inline-block", fontFamily: x.family, fontWeight: weight, fontSize: size, lineHeight: 1.02, color: last ? x.c.accent : color,
                    transform: `translateY(${(1 - s) * 110}%) rotate(${(1 - s) * 4}deg)`, opacity: Math.min(1, s * 1.4),
                    letterSpacing: tracking(x, x.spec.brand.font === "anton" ? "0.01em" : "-0.025em"),
                    textShadow: x.spec.look.glow > 0 && size > x.u * 6 ? `0 0 ${Math.min(size * 0.18, x.u * 3)}px ${hexA(last ? x.c.accent : color, 0.3 * x.spec.look.glow)}` : undefined,
                  }}
                >
                  {word}
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function Sub({ x, text, delay, size }: { x: Ctx; text?: string; delay: number; size?: number }) {
  if (!text) return null;
  const o = lin(x.frame, delay, delay + 10, 0, 1, outCubic);
  const px = size ?? x.u * (x.vertical ? 3.6 : 2.8);
  return (
    <div style={{ fontFamily: fonts.inter, fontWeight: 500, fontSize: px, color: x.c.muted, opacity: o, transform: `translateY(${(1 - o) * px * 0.6}px)`, textAlign: "center", maxWidth: x.w * 0.8, lineHeight: 1.3 }}>
      {text}
    </div>
  );
}

export function Center({ children, gap }: { children: ReactNode; gap?: number }) {
  return <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: gap ?? 24, padding: "0 6%" }}>{children}</AbsoluteFill>;
}

export function titleBlock(x: Ctx, text: string, maxChars: number, maxPx: number) {
  const upper = x.spec.brand.font === "anton" ? text.toUpperCase() : text;
  const lines = wrapLines(upper, maxChars);
  const size = fitSize(lines, x.w * 0.86, maxPx, x.ratio);
  return { upper, lines, size };
}

/** A mark drawn from the brand's name when there is no logo: a gradient tile with its initial. */
/** The brand's logo to draw: the renderer's downloaded copy, else its address (the preview), else none. */
export function logoSrc(x: Ctx): string | undefined {
  const b = x.spec.brand;
  return b.logoFile ? staticFile(b.logoFile) : b.logo;
}

/** A wide logo is a wordmark: it carries the name, so the templates don't write the name beside it again. */
export const logoIsWordmark = (x: Ctx): boolean => Boolean(logoSrc(x)) && (x.spec.brand.logoAspect ?? 1) >= 2.2;

/** The font the brand's name is written in: the brand kit's headline font when there is one. */
export const nameFamily = (x: Ctx): string => (x.spec.brand.wordmarkFont ? familyOf(x.spec.brand.wordmarkFont) : fonts.montserrat);

/**
 * The logo's box for a mark of `size`: its own shape, never stretched. A square logo is `size` by `size`; a wide one
 * keeps about the same visual weight (shorter and wider), a tall one is `size` high; nothing gets wider than `maxW`.
 */
export function logoBox(aspect: number, size: number, maxW: number): { w: number; h: number } {
  const a = Math.max(0.25, Math.min(8, aspect || 1));
  let h = a > 1 ? size / Math.sqrt(a) : size;
  let w = h * a;
  if (w > maxW) {
    h *= maxW / w;
    w = maxW;
  }
  return { w, h };
}

export function Mark({ x, size, build = 1, maxW }: { x: Ctx; size: number; build?: number; maxW?: number }) {
  const src = logoSrc(x);
  if (src) {
    const { w, h } = logoBox(x.spec.brand.logoAspect ?? 1, size, maxW ?? x.w * 0.72);
    // A soft halo in the text colour keeps a dark logo readable on a dark field (and a light one on a light field).
    return (
      <Img
        src={src}
        style={{
          width: w, height: h, objectFit: "contain", transform: `scale(${0.6 + 0.4 * build})`, opacity: Math.min(1, build * 1.5),
          filter: `drop-shadow(0 0 ${Math.max(2, h * 0.06)}px ${hexA(x.c.fg, 0.22)})`,
        }}
      />
    );
  }
  const initial = (x.spec.brand.name.trim()[0] ?? "•").toUpperCase();
  return (
    <div
      style={{
        width: size, height: size, borderRadius: size * 0.28, background: `linear-gradient(135deg, ${x.c.accent}, ${x.c.accent2})`,
        display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.4 + 0.6 * build}) rotate(${(1 - build) * -25}deg)`,
        boxShadow: `0 ${size * 0.12}px ${size * 0.5}px ${hexA(x.c.accent, 0.45)}`, opacity: Math.min(1, build * 1.6),
      }}
    >
      <span style={{ fontFamily: nameFamily(x), fontWeight: 800, fontSize: size * 0.52, color: "#FFFFFF", lineHeight: 1 }}>{initial}</span>
    </div>
  );
}

/**
 * The logo small in a corner (bottom right; higher up on vertical films, clear of the platforms' buttons and captions),
 * on the scenes between the opening and the end card. Fades in and out with the scene.
 */
export function Watermark({ x }: { x: Ctx }) {
  const src = logoSrc(x);
  if (!src || !x.spec.brand.watermark) return null;
  const { w, h } = logoBox(x.spec.brand.logoAspect ?? 1, x.u * (x.vertical ? 5.5 : 4.2), x.w * 0.2);
  const o = lin(x.frame, 0, 8, 0, 1) * lin(x.frame, x.len - 6, x.len, 1, 0) * 0.6;
  const inset = Math.min(x.w, x.h) * 0.05;
  return (
    <Img
      src={src}
      style={{ position: "absolute", width: w, height: h, objectFit: "contain", right: inset, bottom: x.vertical ? x.h * 0.16 : inset, opacity: o,
        filter: `drop-shadow(0 0 ${Math.max(2, h * 0.08)}px rgba(0,0,0,0.35))` }}
    />
  );
}

export function Glass({ x, children, style }: { x: Ctx; children: ReactNode; style?: CSSProperties }) {
  const light = x.spec.look.theme === "light";
  return (
    <div
      style={{
        background: light ? "rgba(255,255,255,0.78)" : `linear-gradient(160deg, ${hexA(x.c.fg, 0.09)}, ${hexA(x.c.fg, 0.03)})`,
        border: `1px solid ${hexA(x.c.fg, light ? 0.1 : 0.14)}`, borderRadius: x.u * 2.4,
        boxShadow: `0 ${x.u * 2}px ${x.u * 6}px rgba(0,0,0,${light ? 0.12 : 0.35})`, ...style,
      }}
    >
      {children}
    </div>
  );
}

export const Check = ({ size, color, draw }: { size: number; color: string; draw: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="11" fill={color} opacity={Math.min(1, draw * 2)} />
    <path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="16" strokeDashoffset={16 * (1 - draw)} />
  </svg>
);

export const Cross = ({ size, color, draw }: { size: number; color: string; draw: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="11" stroke={color} strokeWidth="1.6" opacity={Math.min(1, draw * 2)} />
    <path d="M8 8l8 8M16 8l-8 8" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="12" strokeDashoffset={12 * (1 - draw)} />
  </svg>
);

export const fmt = (n: number, decimals: number) => n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const decimalsOf = (v: number) => (Number.isInteger(v) ? 0 : Math.min(2, (String(v).split(".")[1] ?? "").length));

