import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BrowserWindow, Cursor, PHTag, StoryText, Black } from '../components/kit';
import { Grain, Vignette } from '../effects/Film';
import { Sfx, fadeVol } from '../audio/Sfx';
import { clamp, silk, inOut, noise1, FONT, BRAND } from '../lib';
import type { Beat } from '../timeline';

const COOL = 'saturate(0.6) brightness(0.92) contrast(1.08) hue-rotate(8deg)';
const Stage: React.FC<{ children: React.ReactNode; tilt?: number; f: number; dur: number }> = ({ children, tilt = -8, f, dur }) => {
  const p = interpolate(f, [0, dur], [0, 1], { ...clamp, easing: inOut });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #0b0f16, #000 75%)', perspective: 1800 }}>
      <AbsoluteFill style={{ transform: `rotateY(${tilt + p * 4}deg) rotateX(${4 - p * 2}deg) scale(${1 + p * 0.06})`, transformStyle: 'preserve-3d', filter: COOL }}>{children}</AbsoluteFill>
      <Vignette strength={0.75} />
      <Grain opacity={0.13} />
    </AbsoluteFill>
  );
};

/** A minimal generic Publish/Deploy dialog (code-built stand-in until the real screen recording arrives). */
export const PublishDialog: React.FC<{ label: string; title: string; hover: number; pressed?: number }> = ({ label, title, hover, pressed = 0 }) => (
  <div style={{ position: 'absolute', left: '50%', top: '50%', width: 560, transform: 'translate(-50%,-50%)', background: 'rgba(20,20,26,0.96)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 16, padding: '30px 34px', boxShadow: '0 40px 100px rgba(0,0,0,0.85)', fontFamily: FONT.sans, color: '#eaeaee' }}>
    <div style={{ fontSize: 26, fontWeight: 600 }}>{title}</div>
    <div style={{ fontSize: 16, color: '#8b8a87', marginTop: 10, lineHeight: 1.5 }}>This will make your project visible to everyone.</div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 30 }}>
      <div style={{ padding: '12px 20px', borderRadius: 10, fontSize: 17, color: '#aaa', border: '1px solid rgba(255,255,255,0.12)' }}>Cancel</div>
      <div style={{ padding: '12px 26px', borderRadius: 10, fontSize: 17, fontWeight: 600, color: '#fff', background: hover > 0 ? `rgb(${227 + 20 * hover},${23 + 30 * hover},${55 + 30 * hover})` : BRAND.crimson, boxShadow: `0 0 ${30 * hover}px rgba(227,23,55,${0.6 * hover})`, transform: `scale(${1 + 0.03 * hover - 0.05 * pressed})` }}>{label}</div>
    </div>
  </div>
);
// Publish button centre in screen px (dialog centred at 960,540)
const BTN = { x: 960 + 280 - 34 - 55, y: 540 + 62 };

export const A6Scroll: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const scroll = interpolate(f, [0, b.dur], [0, 2600], { ...clamp, easing: inOut });
  return (
    <Stage f={f} dur={b.dur}>
      <BrowserWindow src="era/era_home_full.jpg" w={1500} h={860} imgH={9000 * 1500 / 1920} scroll={scroll * 1500 / 1920} style={{ left: 210, top: 110 }} />
      <PHTag label="old projects · real capture of Era AI (local copy)" />
      <Sfx name="fan_hum" at={0} dur={b.dur} vol={0.3} />
      {Array.from({ length: 8 }).map((_, i) => <Sfx key={i} name="click_soft" at={10 + i * Math.floor(b.dur / 9)} vol={0.08} dur={6} />)}
    </Stage>
  );
};

/** Device B: cursor hovers over Publish… and never clicks. Cut away. `n` = how many times (each a little longer). */
export const A6Hover: React.FC<{ b: Beat; n: 1 | 2; src: string; label: string; title: string; lowThird?: string }> = ({ b, n, src, label, title, lowThird }) => {
  const f = useCurrentFrame();
  const arrive = Math.round(b.dur * 0.25);
  const cutAt = b.dur - (n === 1 ? 8 : 6);
  const hx = interpolate(f, [0, arrive], [BTN.x + 420, BTN.x], { ...clamp, easing: silk });
  const hy = interpolate(f, [0, arrive], [BTN.y + 260, BTN.y], { ...clamp, easing: silk });
  const tremor = f > arrive ? (noise1(f / 4, 3) - 0.5) * 2.2 : 0; // hand hesitating
  const hover = interpolate(f, [arrive - 4, arrive + 4], [0, 1], clamp);
  const dialogIn = interpolate(f, [4, 18], [0, 1], { ...clamp, easing: silk });
  if (f >= cutAt) return <Black />;
  return (
    <Stage f={f} dur={b.dur} tilt={n === 1 ? -6 : 6}>
      <BrowserWindow src={src} w={1500} h={860} style={{ left: 210, top: 110 }} dim={0.45 * dialogIn} />
      <AbsoluteFill style={{ opacity: dialogIn, transform: `scale(${0.96 + 0.04 * dialogIn})` }}><PublishDialog label={label} title={title} hover={hover} /></AbsoluteFill>
      <Cursor x={hx + tremor} y={hy + tremor * 0.6} />
      {lowThird && <StoryText text={lowThird} start={Math.round(b.dur * 0.35)} size={26} y="90%" font={FONT.serif} spacing={5} color="rgba(242,239,232,0.8)" />}
      <PHTag label={`"${label}" hover · code-built dialog over real Era AI capture`} />
      <Sfx name="click_soft" at={arrive} vol={0.18} dur={6} />
      <Sfx name="clock_tick" at={0} dur={b.dur} vol={n === 1 ? 0.25 : 0.5} />
    </Stage>
  );
};

/** Browser tabs of abandoned projects (real Era AI pages + their real titles). */
const TABS = [
  { src: 'era/era_creators.jpg', t: 'Era for Creators — the AI editing system…' },
  { src: 'era/era_pricing.jpg', t: 'Pricing — monthly plans · Era AI' },
  { src: 'era/era_developers.jpg', t: 'API & MCP — connect Era AI anywhere' },
  { src: 'era/era_earlyaccess.jpg', t: 'Early access · Era AI' },
];
export const A6Tabs: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const i = Math.min(TABS.length - 1, Math.floor(f / (b.dur / TABS.length)));
  return (
    <Stage f={f} dur={b.dur} tilt={-4}>
      <BrowserWindow src={TABS[i].src} w={1500} h={860} tabs={TABS.map((x) => x.t)} active={i} style={{ left: 210, top: 110 }} />
      <PHTag label="browser tabs · real Era AI captures" />
      {TABS.map((_, k) => <Sfx key={k} name="click_soft" at={Math.round(k * b.dur / TABS.length)} vol={0.15} dur={6} />)}
    </Stage>
  );
};

/** Closing an abandoned project window. */
export const A6Close: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const closeAt = Math.round(b.dur * 0.62);
  const c = interpolate(f, [closeAt, closeAt + 10], [1, 0], { ...clamp, easing: silk });
  const cx = interpolate(f, [0, closeAt - 6], [900, 236], { ...clamp, easing: silk }), cy = interpolate(f, [0, closeAt - 6], [700, 130], { ...clamp, easing: silk });
  return (
    <Stage f={f} dur={b.dur} tilt={3}>
      <AbsoluteFill style={{ opacity: c, transform: `scale(${0.9 + 0.1 * c})` }}>
        <BrowserWindow src="era/era_earlyaccess.jpg" w={1500} h={860} style={{ left: 210, top: 110 }} />
      </AbsoluteFill>
      {f < closeAt + 10 && <Cursor x={cx} y={cy} pressed={f >= closeAt - 2 && f < closeAt + 2 ? 1 : 0} />}
      <Sfx name="window_close" at={closeAt} vol={0.6} />
    </Stage>
  );
};
