import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BRAND, FONT, LOGO_PATH, clamp, lerp, noise1, rand, silk, inOut } from '../lib';
import { Sfx } from '../audio/Sfx';

/* ───────── Typewriter (Places cards): each letter lands with a micro camera shake + key strike ───────── */
export const Typewriter: React.FC<{ text: string; start?: number; cps?: number; size?: number; sub?: string; subAt?: number; y?: string; sound?: boolean; color?: string }> = ({ text, start = 0, cps = 16, size = 44, sub, subAt, y = '50%', sound = true, color = '#f2efe8' }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const per = fps / cps;
  const n = Math.max(0, Math.min(text.length, Math.floor((f - start) / per) + 1));
  const lastStrike = start + (n - 1) * per;
  const since = f - lastStrike;
  const shake = n > 0 && n <= text.length && since < 3 && f >= start ? (3 - since) * 0.9 : 0;
  const sx = (rand(n * 13) - 0.5) * shake, sy = (rand(n * 29) - 0.5) * shake;
  const focus = interpolate(f, [start - 6, start + 4], [6, 0], clamp);
  const strikes = Array.from({ length: text.length }, (_, i) => start + i * per).filter((_, i) => text[i] !== ' ');
  const subStart = subAt ?? start + text.length * per + 10;
  const subO = sub ? interpolate(f, [subStart, subStart + 14], [0, 1], { ...clamp, easing: silk }) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: y, transform: `translate(${sx}px, calc(-50% + ${sy}px))`, textAlign: 'center' }}>
        <div style={{ fontFamily: FONT.type, fontSize: size, letterSpacing: size * 0.16, color, filter: `blur(${focus}px)`, textShadow: '0 0 18px rgba(255,240,220,0.35)', whiteSpace: 'pre' }}>
          {text.slice(0, n)}<span style={{ opacity: f % 16 < 8 && n < text.length + 1 ? 0.9 : 0 }}>▌</span>
          <span style={{ visibility: 'hidden' }}>{text.slice(n)}</span>
        </div>
        {sub && (
          <div style={{ marginTop: 18, fontFamily: FONT.serif, fontSize: size * 0.62, letterSpacing: 6, color: 'rgba(242,239,232,0.75)', opacity: subO, filter: `blur(${(1 - subO) * 4}px)` }}>{sub}</div>
        )}
      </div>
      {sound && strikes.map((s, i) => <Sfx key={i} name="keystrike" at={s} vol={0.32 + 0.08 * rand(i)} dur={12} />)}
    </AbsoluteFill>
  );
};

/* ───────── Story line: editorial serif, arrives by a focus pull (never pops) ───────── */
export const StoryText: React.FC<{ text: string; start?: number; end?: number; size?: number; y?: string; font?: string; spacing?: number; weight?: number; color?: string; italic?: boolean }> = ({ text, start = 0, end, size = 64, y = '50%', font = FONT.serif, spacing = 2, weight = 400, color = '#f2efe8', italic }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [start, start + 20], [0, 1], { ...clamp, easing: silk });
  const b = end ? interpolate(f, [end - 12, end], [1, 0], clamp) : 1;
  const o = a * b;
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: y, transform: `translateY(-50%) scale(${1.04 - 0.04 * a})`, textAlign: 'center', fontFamily: font, fontSize: size, letterSpacing: spacing, fontWeight: weight, color, opacity: o, filter: `blur(${(1 - a) * 10}px)`, fontStyle: italic ? 'italic' : undefined, textShadow: '0 0 30px rgba(0,0,0,0.6)' }}>
      {text}
    </div>
  );
};

/* ───────── Graded photo with Ken Burns, halation and grade ───────── */
export type Grade = 'bw' | 'warm' | 'natural' | 'cool' | 'brand';
export const GRADE: Record<Grade, string> = {
  bw: 'grayscale(1) contrast(1.35) brightness(1.02)',
  warm: 'sepia(0.32) saturate(0.85) contrast(1.06) brightness(1.04)',
  natural: 'saturate(0.92) contrast(1.12) brightness(0.98)',
  cool: 'saturate(0.6) contrast(1.15) brightness(0.8) hue-rotate(8deg)',
  brand: 'saturate(1.0) contrast(1.1)',
};
export const Photo: React.FC<{ src: string; from?: [number, number, number]; to?: [number, number, number]; dur: number; grade?: Grade; fit?: 'cover' | 'contain'; halation?: number; pos?: string; ease?: (t: number) => number; extraFilter?: string }> = ({ src, from = [1.0, 0, 0], to = [1.08, 0, 0], dur, grade = 'natural', fit = 'cover', halation = 0.25, pos = '50% 50%', ease = inOut, extraFilter = '' }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], { ...clamp, easing: ease });
  const s = from[0] + (to[0] - from[0]) * p, x = from[1] + (to[1] - from[1]) * p, y = from[2] + (to[2] - from[2]) * p;
  const style: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: fit, objectPosition: pos, transform: `scale(${s}) translate(${x}%, ${y}%)` };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img src={staticFile(src)} style={{ ...style, filter: `${GRADE[grade]} ${extraFilter}` }} />
      {halation > 0 && <Img src={staticFile(src)} style={{ ...style, filter: `${GRADE[grade]} blur(14px) brightness(1.4)`, mixBlendMode: 'screen', opacity: halation }} />}
    </AbsoluteFill>
  );
};

/* ───────── The dark volumetric void (god ray + dust) that the memory prints float in ───────── */
export const Void: React.FC<{ tint?: string; ray?: number }> = ({ tint = '255,226,190', ray = 1 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 45%, #121010 0%, #050505 60%, #000 100%)' }}>
      <AbsoluteFill style={{ background: `conic-gradient(from 160deg at 30% -10%, rgba(0,0,0,0) 0deg, rgba(${tint},${0.10 * ray}) 14deg, rgba(${tint},${0.05 * ray}) 22deg, rgba(0,0,0,0) 34deg)`, filter: 'blur(18px)' }} />
      {Array.from({ length: 70 }).map((_, i) => {
        const x = rand(i * 3) * 100 + Math.sin(f / 90 + i) * 1.2, yy = (rand(i * 3 + 1) * 100 - f * 0.02 * (0.5 + rand(i))) % 100;
        const inRay = Math.max(0, 1 - Math.abs(x - (20 + yy * 0.35)) / 18);
        return <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${(yy + 100) % 100}%`, width: 2 + rand(i * 7) * 3, height: 2 + rand(i * 7) * 3, borderRadius: '50%', background: `rgba(${tint},${(0.15 + 0.6 * inRay) * (0.6 + 0.4 * Math.sin(f / 10 + i))})`, filter: 'blur(0.6px)' }} />;
      })}
    </AbsoluteFill>
  );
};

/* ───────── A physical print floating in 3D (paper border, thickness shadow, slight curl via lighting) ───────── */
export const Print: React.FC<{ src: string; w: number; h: number; dur: number; grade?: Grade; cam?: { from: [number, number, number, number]; to: [number, number, number, number] }; rot?: [number, number, number]; pos?: string; border?: number; opacity?: number; children?: React.ReactNode }> = ({ src, w, h, dur, grade = 'warm', cam = { from: [1, 0, 0, 0], to: [1.12, 0, 0, 0] }, rot = [4, -10, -2], pos = '50% 50%', border = 18, opacity = 1, children }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], { ...clamp, easing: inOut });
  const [s0, x0, y0, z0] = cam.from, [s1, x1, y1, z1] = cam.to;
  const s = s0 + (s1 - s0) * p, x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p, z = z0 + (z1 - z0) * p;
  const t = f / 30;
  const rx = rot[0] + Math.sin(t * 0.5) * 1.2, ry = rot[1] + Math.sin(t * 0.37) * 2 + p * 6, rz = rot[2] + Math.sin(t * 0.43) * 0.6;
  const light = 50 + ry * 2; // highlight drifts as the print turns
  return (
    <AbsoluteFill style={{ perspective: 1600, opacity }}>
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: w + border * 2, height: h + border * 2, transform: `translate(-50%,-50%) translate3d(${x}px, ${y}px, ${z}px) scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`, transformStyle: 'preserve-3d', background: '#e9e3d6', boxShadow: '0 40px 80px rgba(0,0,0,0.75), 0 8px 18px rgba(0,0,0,0.6)', borderRadius: 3 }}>
        <div style={{ position: 'absolute', inset: border, overflow: 'hidden', background: '#000' }}>
          <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: GRADE[grade] }} />
          <Img src={staticFile(src)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: `${GRADE[grade]} blur(12px) brightness(1.5)`, mixBlendMode: 'screen', opacity: 0.22 }} />
          {children}
        </div>
        {/* paper sheen + curl shading */}
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(${100 + ry}deg, rgba(255,255,255,0) ${light - 30}%, rgba(255,250,240,0.16) ${light}%, rgba(255,255,255,0) ${light + 25}%), linear-gradient(90deg, rgba(0,0,0,0.18), rgba(0,0,0,0) 12%, rgba(0,0,0,0) 88%, rgba(0,0,0,0.22))`, pointerEvents: 'none' }} />
      </div>
    </AbsoluteFill>
  );
};

/* ───────── Mouse cursor (glossy arrow) with hover tick / click shockwave ───────── */
export const Cursor: React.FC<{ x: number; y: number; pressed?: number; ring?: number }> = ({ x, y, pressed = 0, ring = 0 }) => (
  <>
    {ring > 0 && ring < 1 && (
      <div style={{ position: 'absolute', left: x, top: y, width: 40 + ring * 900, height: 40 + ring * 900, transform: 'translate(-50%,-50%)', borderRadius: '50%', border: `${3 - ring * 2}px solid rgba(255,255,255,${0.9 * (1 - ring)})`, boxShadow: `0 0 ${40 * (1 - ring)}px rgba(255,80,100,${0.6 * (1 - ring)})` }} />
    )}
    <svg width={44} height={56} viewBox="0 0 22 28" style={{ position: 'absolute', left: x - 3, top: y - 2, transform: `scale(${1 - pressed * 0.12})`, transformOrigin: '3px 2px', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.6))' }}>
      <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#cfcfd6" /></linearGradient></defs>
      <path d="M2 1 L2 22 L7.5 17 L11 25.5 L14.5 24 L11 15.8 L18.5 15.8 Z" fill="url(#cg)" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  </>
);

/* ───────── Dark-glass browser window (address bar hidden by default) ───────── */
export const BrowserWindow: React.FC<{ src: string; w: number; h: number; scroll?: number; imgH?: number; tabs?: string[]; active?: number; children?: React.ReactNode; style?: React.CSSProperties; dim?: number }> = ({ src, w, h, scroll = 0, imgH, tabs, active = 0, children, style, dim = 0 }) => (
  <div style={{ position: 'absolute', width: w, height: h, borderRadius: 14, overflow: 'hidden', background: 'rgba(14,14,18,0.92)', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 50px 120px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.12)', ...style }}>
    <div style={{ height: 38, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 8, background: 'linear-gradient(#1c1c22,#141418)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{ width: 11, height: 11, borderRadius: '50%', background: c, opacity: 0.55 }} />)}
      {tabs && <div style={{ display: 'flex', gap: 4, marginLeft: 14 }}>{tabs.map((t, i) => (
        <div key={i} style={{ fontFamily: FONT.sans, fontSize: 12, color: i === active ? '#ddd' : '#777', background: i === active ? 'rgba(255,255,255,0.08)' : 'transparent', padding: '6px 12px', borderRadius: 8, maxWidth: 170, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t}</div>))}</div>}
    </div>
    <div style={{ position: 'absolute', top: 38, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: -scroll, width: '100%', height: imgH ?? 'auto' }} />
      {dim > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${dim})` }} />}
      {children}
    </div>
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 30%)', pointerEvents: 'none' }} />
  </div>
);

/* ───────── POWER logo: the site's mark + wordmark (Geist). `oSlot` leaves the O empty for the ball. ───────── */
export const PowerLogo: React.FC<{ size?: number; color?: string; markColor?: string; oSlot?: boolean; oContent?: React.ReactNode; reveal?: number; dot?: boolean; wordOpacity?: number }> = ({ size = 120, color = '#f4f4f5', markColor, oSlot, oContent, reveal = 1, dot, wordOpacity = 1 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.28, opacity: reveal }}>
    <svg width={size} height={size} viewBox="0 0 100 100"><path d={LOGO_PATH} fill={markColor ?? color} fillRule="evenodd" /></svg>
    <div style={{ fontFamily: FONT.sans, fontWeight: 700, fontSize: size * 0.92, letterSpacing: -size * 0.02, color, lineHeight: 1, display: 'flex', alignItems: 'center' }}>
      <span style={{ opacity: wordOpacity }}>P</span>
      <span style={{ position: 'relative', display: 'inline-block', width: oSlot ? size * 0.74 : undefined, height: oSlot ? size * 0.74 : undefined }}>
        {!oSlot && <span style={{ opacity: wordOpacity }}>O</span>}
        {oSlot && oContent && <span style={{ position: 'absolute', left: 0, top: 0, width: size * 0.74, height: size * 0.74 }}>{oContent}</span>}
      </span>
      <span style={{ opacity: wordOpacity }}>WER</span>
      {dot && <span style={{ color: BRAND.crimson }}>.</span>}
    </div>
  </div>
);

export const Black: React.FC = () => <AbsoluteFill style={{ background: '#000' }} />;

/** Fade a whole beat in/out (frames). */
export const Fade: React.FC<{ dur: number; inF?: number; outF?: number; children: React.ReactNode }> = ({ dur, inF = 0, outF = 0, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(inF ? interpolate(f, [0, inF], [0, 1], clamp) : 1, outF ? interpolate(f, [dur - outF, dur], [1, 0], clamp) : 1);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/** Small "STAND-IN" / "[PH]" tag so placeholders are never mistaken for final footage. */
export const PHTag: React.FC<{ label: string }> = ({ label }) => (
  <div style={{ position: 'absolute', left: 28, bottom: 24, fontFamily: FONT.mono, fontSize: 13, letterSpacing: 2, color: 'rgba(255,255,255,0.5)', border: '1px dashed rgba(255,255,255,0.3)', padding: '3px 8px', borderRadius: 3, background: 'rgba(0,0,0,0.3)', zIndex: 900 }}>[PH] {label}</div>
);

export { lerp, noise1, rand, silk, BRAND, FONT };
