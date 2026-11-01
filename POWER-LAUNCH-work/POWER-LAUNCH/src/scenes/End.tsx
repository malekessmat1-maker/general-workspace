import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { StoryText, Print, Void } from '../components/kit';
import { LogoHero } from './Act7';
import { Grain, Vignette } from '../effects/Film';
import { Sfx } from '../audio/Sfx';
import { clamp, silk, slowIn, inOut, rand, FONT, BRAND } from '../lib';
import { hasFounder } from './Act1';
import type { Beat } from '../timeline';

export const EndSome: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <StoryText text="SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD." start={6} end={b.dur} size={50} spacing={8} />
    <Grain opacity={0.06} />
  </AbsoluteFill>
);

/** THIS ONE WILL. — assembles from particles. */
export const EndWill: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, b.dur * 0.55], [0, 1], { ...clamp, easing: silk });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {Array.from({ length: 260 }).map((_, i) => {
        const tx = 960 + (rand(i * 3) - 0.5) * 620, ty = 540 + (rand(i * 3 + 1) - 0.5) * 70;
        const a = rand(i * 7) * Math.PI * 2, d = 500 + rand(i * 11) * 900;
        const x = tx + Math.cos(a) * d * (1 - p), y = ty + Math.sin(a) * d * (1 - p);
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 3, height: 3, borderRadius: '50%', background: `rgba(255,245,235,${(1 - p) * 0.9 + 0.05})` }} />;
      })}
      <StoryText text="THIS ONE WILL." start={Math.round(b.dur * 0.3)} size={76} spacing={14} />
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};

/** POWER logo animation + sonic logo (ball strike + click + sub → one tone). */
export const EndLogo: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const r = interpolate(f, [0, 22], [0, 1], { ...clamp, easing: silk });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: r, filter: `blur(${(1 - r) * 12}px)`, transform: `scale(${0.94 + 0.06 * r})` }}><LogoHero ballSpin={f * 0.03} /></AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, rgba(227,23,55,${0.18 * Math.max(0, 1 - f / 30)}), rgba(0,0,0,0) 50%)` }} />
      <Grain opacity={0.05} />
      <Sfx name="sonic_logo" at={0} vol={1} />
    </AbsoluteFill>
  );
};

/** Logo slides up. The elevator print fades in: Malek & Yussuf. "Everything has a beginning. This is ours." */
export const EndOurs: React.FC<{ b: Beat; hold?: boolean }> = ({ b, hold }) => {
  const f = useCurrentFrame();
  const up = hold ? 1 : interpolate(f, [0, 20], [0, 1], { ...clamp, easing: silk });
  const printO = hold ? 1 : interpolate(f, [10, 34], [0, 1], { ...clamp, easing: silk });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: printO }}>
        <Void tint="210,220,235" ray={0.8} />
        <Print src="personal/partner_elevator.jpg" w={430} h={687} dur={b.dur} grade="natural" cam={{ from: [hold ? 1.06 : 0.96, 0, 40, 0], to: [hold ? 1.12 : 1.06, 0, 40, 0] }} rot={[2, -10, -1]} />
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateY(${-up * 420}px) scale(${1 - up * 0.55})` }}><LogoHero /></AbsoluteFill>
      {!hold && <StoryText text="Everything has a beginning. This is ours." start={26} size={44} y="90%" spacing={1} italic />}
      {hold && <StoryText text="FOUNDED BY MALEK ESSMAT & YUSSUF TAMER" start={6} size={24} y="91%" spacing={8} />}
      <Vignette strength={0.55} />
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};

export const EndUrl: React.FC<{ b: Beat; showFounders: boolean }> = ({ b, showFounders }) => {
  const f = useCurrentFrame();
  const anyFounder = showFounders && ['garage', 'office', 'dorm', 'warehouse'].some((k) => hasFounder(k as any));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: 'translateY(-70px) scale(0.8)' }}><LogoHero /></AbsoluteFill>
      <StoryText text="power-studio.vercel.app" start={4} size={34} y="64%" font={FONT.sans} spacing={2} />
      <StoryText text="CHAPTER 01" start={16} size={18} y="72%" font={FONT.mono} spacing={10} color="rgba(255,255,255,0.6)" />
      {anyFounder && (
        <div style={{ position: 'absolute', bottom: 34, left: 0, right: 0, textAlign: 'center', fontFamily: FONT.sans, fontSize: 13, lineHeight: 1.6, color: 'rgba(255,255,255,0.42)', opacity: interpolate(f, [10, 25], [0, 1], clamp) }}>
          Not affiliated with or endorsed by any person or company shown.<br />
          Photos: Steve Jobs, Bernard Gotfryd (1984), public domain · Bill Gates, Albuquerque Police Dept. (1977), public domain · Mark Zuckerberg, Elaine &amp; Priscilla Chan (2005), CC BY 2.5 · Elon Musk, “FlyingSinger” (2006), CC BY 2.0 — via Wikimedia Commons
        </div>
      )}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

/** Bookend: the frame collapses back into the vertical slit; MY moments strobe inside; the line goes out. */
const MINE = ['personal/IMG_4532.jpg', 'personal/IMG_2667.jpg', 'personal/IMG_6423.jpg', 'personal/DSC_6327.jpg', 'era/era_create.jpg'];
export const EndSlit: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const d = b.dur;
  const w = interpolate(f, [0, 10, d * 0.45, d * 0.62, d * 0.8], [1920, 1080 * 9 / 16, 1080 * 9 / 16 * 0.9, 50, 2], { ...clamp, easing: inOut });
  const h = interpolate(f, [0, 10, d * 0.62, d * 0.85, d], [1080, 960, 760, 700, 0], { ...clamp, easing: silk });
  const idx = Math.floor(f / 4) % MINE.length;
  const strobe = f > 8 && f < d * 0.78;
  const lineOnly = f >= d * 0.78;
  const flashes = Array.from({ length: Math.floor((d * 0.78 - 8) / 4) }, (_, i) => 8 + i * 4);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: w, height: h, transform: 'translate(-50%,-50%)', overflow: 'hidden', background: lineOnly ? 'rgba(255,255,255,0.95)' : '#000', boxShadow: `0 0 40px 6px rgba(255,255,255,0.3), -3px 0 0 rgba(255,40,60,0.5), 3px 0 0 rgba(60,200,255,0.5)` }}>
        {strobe && <Img src={staticFile(MINE[idx])} style={{ position: 'absolute', left: '50%', top: '50%', width: 1920, height: 1080, transform: 'translate(-50%,-50%)', objectFit: 'cover', filter: 'contrast(1.2) saturate(0.85)' }} />}
        {!strobe && !lineOnly && <Img src={staticFile('personal/partner_elevator.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.4)' }} />}
      </div>
      <Grain opacity={0.08} />
      {flashes.map((t, i) => <Sfx key={i} name="click_soft" at={t} vol={0.22} dur={6} />)}
      <Sfx name="reverse_swell" at={Math.round(d * 0.4)} vol={0.4} />
      <Sfx name="hum" at={Math.round(d * 0.7)} dur={Math.round(d * 0.3)} vol={(x) => interpolate(x, [0, d * 0.3], [0.25, 0], clamp)} />
    </AbsoluteFill>
  );
};
