import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BrowserWindow, Cursor, StoryText, PowerLogo, Print, Void } from '../components/kit';
import { PublishDialog } from './Act6';
import { ShatterToLogo, TennisBall } from '../components/Hero3D';
import { Grain, Vignette } from '../effects/Film';
import { Sfx, fadeVol } from '../audio/Sfx';
import { clamp, silk, slowIn, inOut, rand, noise1, FONT, BRAND, LOGO_PATH } from '../lib';
import type { Beat } from '../timeline';

export const A7ButThis: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <StoryText text="BUT THIS TIME…" start={12} size={56} spacing={14} />
    <Grain opacity={0.08} />
    <Sfx name="heartbeat" at={0} vol={1} />
  </AbsoluteFill>
);

/** I DECIDED TO STOP WAITING. — black, one heartbeat (merged script v1.1). */
export const A7Decide: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <StoryText text="I DECIDED TO STOP WAITING." start={8} size={52} spacing={12} />
    <Grain opacity={0.08} />
    <Sfx name="heartbeat" at={2} vol={0.8} />
  </AbsoluteFill>
);

/** Third time. Cursor over "Deploy". It clicks. The click is the first note of the sonic logo. */
export const A7Click: React.FC<{ b: Beat; clickAt: number }> = ({ b, clickAt }) => {
  const f = useCurrentFrame();
  const BTNX = 960 + 280 - 34 - 55, BTNY = 540 + 62;
  const pressed = f >= clickAt && f < clickAt + 3 ? 1 : 0;
  const ring = f >= clickAt ? (f - clickAt) / 14 : 0;
  const flash = interpolate(f, [clickAt, clickAt + 2, clickAt + 10], [0, 0.6, 0], clamp);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #0b0f16, #000 75%)' }}>
      <AbsoluteFill style={{ filter: 'saturate(0.6) brightness(0.8)', transform: `scale(${1 + 0.03 * Math.min(1, f / b.dur)})` }}>
        <BrowserWindow src="era/era_create.jpg" w={1500} h={860} style={{ left: 210, top: 110 }} dim={0.45} />
        <PublishDialog label="Deploy" title="Deploy to production?" hover={1} pressed={pressed} />
      </AbsoluteFill>
      <Cursor x={BTNX + (f < clickAt ? (noise1(f / 4, 9) - 0.5) * 2 : 0)} y={BTNY} pressed={pressed} ring={ring} />
      <AbsoluteFill style={{ background: `rgba(255,255,255,${flash})` }} />
      <StoryText text="AND START BUILDING." start={clickAt + 4} size={40} y="93%" spacing={12} />
      <Vignette strength={0.7} />
      <Grain opacity={0.1} />
      <Sfx name="click" at={clickAt} vol={1} />
      <Sfx name="shockwave" at={clickAt} vol={0.7} />
    </AbsoluteFill>
  );
};

/** Glass windows shatter → shards pulled magnetically into the POWER mark → the ball rolls in as the "O". */
export const A7Shatter: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const settle = Math.round(b.dur * 0.62);
  const toLogo = interpolate(f, [settle - 2, settle + 18], [0, 1], { ...clamp, easing: silk });
  // final 2D logo layout: mark at left, wordmark right; the ball rolls into the O
  const ballP = interpolate(f, [settle + 4, b.dur - 4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: 1 - toLogo }}>
        <React.Suspense fallback={null}>
          <ShatterToLogo w={1920} h={1080} srcs={['era/era_home.jpg', 'era/era_create.jpg', 'era/era_earlyaccess.jpg']} impact={0} assemble={[10, settle - 4]} settle={settle} />
        </React.Suspense>
      </AbsoluteFill>
      {toLogo > 0 && (
        <AbsoluteFill style={{ opacity: Math.min(1, toLogo * 3) }}>
          <LogoHero markIntro={1 - toLogo} wordOpacity={toLogo} ballDy={ballP < 0.6 ? -700 * (1 - (ballP / 0.6) ** 2) : -60 * Math.sin(((ballP - 0.6) / 0.4) * Math.PI)} />
        </AbsoluteFill>
      )}
      <Vignette strength={0.5} />
      <Grain opacity={0.08} />
      <Sfx name="shatter" at={0} vol={0.9} />
      <Sfx name="whoosh" at={Math.round(settle * 0.4)} vol={0.4} />
      <Sfx name="ball_bounce" at={Math.round(settle + 4 + 0.6 * (b.dur - 8 - settle))} vol={0.55} />
    </AbsoluteFill>
  );
};

/** First present-day face reveal (Device D). Slow push, deep shadows, the orange date stamp glowing (callback to the Act 1 date cards). */
export const A7Face: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const glow = 0.5 + 0.5 * Math.sin(f / 9);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Print src="personal/present_blackshirt_2026-07-18.jpg" w={720} h={958} dur={b.dur} grade="natural" pos="50% 0%" cam={{ from: [1.0, 0, 40, 0], to: [1.16, 0, 90, 0] }} rot={[0, 0, 0]} border={0}>
        {/* date stamp 18.07.2026 02:45 sits at x≈8–13%, y≈64–94% of the visible frame */}
        <div style={{ position: 'absolute', left: '4%', top: '62%', width: '14%', height: '34%', background: `radial-gradient(ellipse, rgba(255,140,40,${0.25 + 0.2 * glow}), rgba(0,0,0,0) 70%)`, mixBlendMode: 'screen', filter: 'blur(6px)' }} />
      </Print>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 40% 60% at 50% 40%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.85) 100%)' }} />
      <Grain opacity={0.12} />
    </AbsoluteFill>
  );
};

/** Site copy in extruded 3D type: "From the first frame to the final post…" → "Content that commands attention." */
const Extruded: React.FC<{ text: string; size: number; o: number; z: number; dot?: boolean }> = ({ text, size, o, z, dot }) => (
  <div style={{ fontFamily: FONT.sans, fontWeight: 600, fontSize: size, letterSpacing: -size * 0.03, color: '#f4f4f5', opacity: o, transform: `translateZ(${z}px)`, filter: `blur(${(1 - o) * 8}px)`, textShadow: Array.from({ length: 10 }, (_, i) => `${i * 0.6}px ${i * 0.9}px 0 rgba(60,8,18,${0.9 - i * 0.07})`).join(',') + ', 0 30px 60px rgba(0,0,0,0.8)' }}>
    {text}{dot && <span style={{ color: BRAND.crimson }}>.</span>}
  </div>
);
export const A7Type: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const half = Math.round(b.dur * 0.48);
  const a = interpolate(f, [2, 18, half - 6, half], [0, 1, 1, 0], clamp);
  const c = interpolate(f, [half, half + 16], [0, 1], { ...clamp, easing: silk });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 60%, #1a0a0f, ${BRAND.ink} 60%, #000)`, perspective: 1200 }}>
      <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotateX(${12 - f * 0.08}deg) rotateY(${-10 + f * 0.1}deg)`, transformStyle: 'preserve-3d' }}>
        {f < half ? <Extruded text="From the first frame to the final post…" size={76} o={a} z={f * 0.8} /> : <div style={{ textAlign: 'center' }}><Extruded text="Content that" size={130} o={c} z={0} /><Extruded text="commands attention" size={130} o={c} z={0} dot /></div>}
      </AbsoluteFill>
      {/* light sweep */}
      <AbsoluteFill style={{ background: `linear-gradient(110deg, rgba(255,255,255,0) ${-20 + f * 1.2}%, rgba(255,255,255,0.06) ${-10 + f * 1.2}%, rgba(255,255,255,0) ${0 + f * 1.2}%)` }} />
      <Vignette strength={0.6} />
      <Grain opacity={0.08} />
      <Sfx name="whoosh" at={0} vol={0.35} />
      <Sfx name="whoosh" at={half} vol={0.35} />
    </AbsoluteFill>
  );
};

/** Before / After: one real clip goes Raw → Light → Medium → Complex, with a 3D wipe + speed ramp on each hit. */
const LEVELS = [{ src: 'site/el/ba_raw.jpg', l: 'RAW' }, { src: 'site/el/ba_light.jpg', l: 'LIGHT' }, { src: 'site/el/ba_medium.jpg', l: 'MEDIUM' }, { src: 'site/el/ba_complex.jpg', l: 'COMPLEX' }];
export const A7BA: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const seg = b.dur / LEVELS.length;
  const i = Math.min(LEVELS.length - 1, Math.floor(f / seg)); const local = f - i * seg;
  const wipe = interpolate(local, [0, 7], [0, 1], { ...clamp, easing: silk });
  const ry = i === 0 ? 0 : (1 - wipe) * -60;
  return (
    <AbsoluteFill style={{ background: BRAND.ink, perspective: 1600 }}>
      <div style={{ position: 'absolute', top: 80, left: 0, right: 0, textAlign: 'center', fontFamily: FONT.mono, fontSize: 22, letterSpacing: 10, color: 'rgba(255,255,255,0.75)' }}>SAME MOMENT. THREE LEVELS.</div>
      <div style={{ position: 'absolute', left: '50%', top: '54%', width: i === 0 ? 760 : 1520, height: 545, transform: `translate(-50%,-50%) rotateY(${ry}deg) scale(${1 + 0.02 * (local / seg)})`, transformOrigin: 'left center', borderRadius: 18, overflow: 'hidden', boxShadow: '0 40px 120px rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.1)' }}>
        <Img src={staticFile(LEVELS[i].src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
      <div style={{ position: 'absolute', bottom: 70, left: 0, right: 0, textAlign: 'center', fontFamily: FONT.sans, fontWeight: 600, fontSize: 30, letterSpacing: 8, color: i === 0 ? '#aaa' : BRAND.crimsonSoft }}>{LEVELS[i].l}</div>
      <Vignette strength={0.5} />
      <Grain opacity={0.06} />
      {LEVELS.map((_, k) => <Sfx key={k} name={k === 0 ? 'click' : 'ball_impact'} at={Math.round(k * seg)} vol={0.3 + k * 0.15} dur={20} />)}
    </AbsoluteFill>
  );
};

/** The six services as real panels flying past in depth. */
const SVC = ['svc_longform', 'svc_shortform', 'svc_motion', 'svc_strategy', 'svc_production', 'svc_distribution'];
const SVC_LABEL = ['Long-form', 'Short-form', 'Motion', 'Strategy', 'Production', 'Distribution'];
export const A7Services: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const cam = interpolate(f, [0, b.dur], [0, 1], { ...clamp, easing: inOut });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 70%, #1b0b10, ${BRAND.ink} 55%, #000)`, perspective: 1100 }}>
      {SVC.map((s, i) => {
        const z = -2600 + i * 520 + cam * 3400; // panels rush toward camera one after another
        const x = (i % 2 ? 1 : -1) * (360 + (i % 3) * 60), y = ((i % 3) - 1) * 120;
        const o = interpolate(z, [-2600, -1800, 500, 900], [0, 1, 1, 0], clamp);
        return (
          <div key={s} style={{ position: 'absolute', left: '50%', top: '50%', width: 560, transform: `translate(-50%,-50%) translate3d(${x}px, ${y}px, ${z}px) rotateY(${(i % 2 ? -1 : 1) * 18}deg)`, opacity: o }}>
            <div style={{ borderRadius: 20, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.7)', WebkitBoxReflect: 'below 10px linear-gradient(transparent 70%, rgba(255,255,255,0.18))' } as React.CSSProperties}>
              <Img src={staticFile(`site/el/${s}.jpg`)} style={{ width: '100%', display: 'block' }} />
            </div>
            <div style={{ marginTop: 16, fontFamily: FONT.mono, fontSize: 18, letterSpacing: 6, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>{String(i + 1).padStart(2, '0')} · {SVC_LABEL[i].toUpperCase()}</div>
          </div>
        );
      })}
      <Vignette strength={0.55} />
      <Grain opacity={0.06} />
      {SVC.map((_, k) => <Sfx key={k} name="click_soft" at={Math.round(k * b.dur / 6) + 4} vol={0.25} dur={6} />)}
    </AbsoluteFill>
  );
};

/** Camera flies through layered real UI: the 3D chess film (POWER's own Blender work) → BOOST → client portal. */
const LAYERS = [{ src: 'site/el/work_chess_card.jpg', w: 1100, label: 'WORK · BLENDER 3D' }, { src: 'site/el/sec_boost.jpg', w: 1200, label: 'BOOST' }, { src: 'site/el/sec_portal.jpg', w: 1250, label: 'CLIENT PORTAL' }];
export const A7Work: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const cam = interpolate(f, [0, b.dur], [0, 1], { ...clamp, easing: inOut });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, #000, ${BRAND.ink} 60%, #12060a)`, perspective: 1300 }}>
      {LAYERS.map((L, i) => {
        const z = -i * 1500 + cam * 3300;
        const o = interpolate(z, [-3200, -2200, 300, 700], [0, 1, 1, 0], clamp);
        return (
          <div key={i} style={{ position: 'absolute', left: '50%', top: '47%', width: L.w, transform: `translate(-50%,-50%) translate3d(${(i - 1) * 140}px, 0, ${z}px) rotateY(${(i - 1) * -8}deg)`, opacity: o }}>
            <div style={{ borderRadius: 22, overflow: 'hidden', boxShadow: '0 50px 120px rgba(0,0,0,0.85)', WebkitBoxReflect: 'below 14px linear-gradient(transparent 75%, rgba(255,255,255,0.15))' } as React.CSSProperties}>
              <Img src={staticFile(L.src)} style={{ width: '100%', display: 'block' }} />
            </div>
            <div style={{ marginTop: 18, fontFamily: FONT.mono, fontSize: 18, letterSpacing: 8, color: 'rgba(255,255,255,0.65)', textAlign: 'center' }}>{L.label}</div>
          </div>
        );
      })}
      <Vignette strength={0.55} />
      <Grain opacity={0.06} />
      <Sfx name="whoosh" at={Math.round(b.dur * 0.3)} vol={0.3} />
      <Sfx name="whoosh" at={Math.round(b.dur * 0.65)} vol={0.3} />
    </AbsoluteFill>
  );
};

/** The tennis ball sized to sit exactly in the O slot of the wordmark. dx = horizontal offset (px) for rolling in. */
export const BallO: React.FC<{ size: number; spin?: number; dx?: number; dy?: number }> = ({ size, spin = 0, dx = 0, dy = 0 }) => {
  const slot = size * 0.74, W = Math.round(slot * 2.2), pad = (W - slot) / 2;
  const k = (2 * 20 * Math.tan((30 * Math.PI) / 360)) / W; // world units per px in the ball canvas
  return (
    <div style={{ position: 'absolute', left: -pad + dx, top: -pad + dy, width: W, height: W }}>
      <TennisBall w={W} h={W} x={W / 2} y={W / 2 + slot * 0.04} rot={[0.35 + dy / (slot * 0.5), spin, -dx / (slot * 0.5)]} r={slot * 0.47 * k} />
    </div>
  );
};
/** Hero logo frame: POWER with the tennis ball as the O. markIntro 1→0 = the mark starts large & centred (matching the shard mark), then glides into place. */
export const LogoHero: React.FC<{ size?: number; ballSpin?: number; y?: number; ballDx?: number; ballDy?: number; wordOpacity?: number; markIntro?: number }> = ({ size = 150, ballSpin = 0, y = 540, ballDx = 0, ballDy = 0, wordOpacity = 1, markIntro = 0 }) => {
  const q = markIntro;
  const offset = 0.5 * (size * 1.28 + size * 0.92 * 3.9);
  return (
    <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateY(${y - 540}px)` }}>
      <div style={{ transform: `translateX(${offset * q}px) scale(${1 + 2.4 * q})`, transformOrigin: `${size / 2}px 50%` }}>
        <PowerLogo size={size} markColor={BRAND.crimson} oSlot wordOpacity={wordOpacity} oContent={<BallO size={size} spin={ballSpin} dx={ballDx} dy={ballDy} />} />
      </div>
    </AbsoluteFill>
  );
};
export const A7Logo: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, #1a070c, #000 65%)` }}>
      <AbsoluteFill style={{ transform: `scale(${1 + 0.03 * f / b.dur})` }}><LogoHero ballSpin={f * 0.02} /></AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(110deg, rgba(255,255,255,0) ${-30 + f * 2}%, rgba(255,255,255,0.08) ${-20 + f * 2}%, rgba(255,255,255,0) ${-10 + f * 2}%)` }} />
      <Vignette strength={0.5} />
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};
