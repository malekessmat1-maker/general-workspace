import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Photo, Print, Void, PHTag, Black, GRADE } from '../components/kit';
import { Grain, Vignette } from '../effects/Film';
import { TennisBall } from '../components/Hero3D';
import { Sfx, fadeVol } from '../audio/Sfx';
import { clamp, silk, slowIn, inOut, rand, noise1, FONT, BRAND } from '../lib';
import type { Beat } from '../timeline';

/* ═════════════ ACT 2 — BEFORE I KNEW WHERE I WAS GOING (faded warm, floating prints in the void) ═════════════ */
export const A2Child: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill>
    <Void />
    <Print src="personal/IMG_4601.jpg" w={560} h={747} dur={b.dur} grade="warm" cam={{ from: [0.92, 0, 10, 0], to: [1.18, 0, 30, 0] }} rot={[3, -12, -1.5]} />
    <Vignette strength={0.7} />
    <Grain opacity={0.14} />
  </AbsoluteFill>
);

export const A2Cert: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Void />
      {/* push toward the certificates (centre of frame) */}
      <Print src="personal/IMG_2667.jpg" w={560} h={747} dur={b.dur} grade="warm" cam={{ from: [1.0, 0, 0, 0], to: [2.1, 0, 60, 0] }} rot={[2, 10, 1]} />
      <Vignette strength={0.7} />
      <Grain opacity={0.14} />
      <Sfx name="paper" at={6} vol={0.35} />
    </AbsoluteFill>
  );
};

/** Transition: certificate paper texture → clay court texture. First distant tennis-ball bounce. */
export const A2Clay: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const m = interpolate(f, [0, b.dur * 0.75], [0, 1], { ...clamp, easing: inOut });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: 1 - m }}>
        <Photo src="personal/IMG_2667.jpg" dur={b.dur} from={[2.6, 0, 6]} to={[3.4, 0, 6]} grade="warm" halation={0.3} />
        <AbsoluteFill style={{ background: 'rgba(233,227,214,0.55)', mixBlendMode: 'screen' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: m }}>
        {/* the real clay of the court in IMG_4541, macro */}
        <Photo src="personal/IMG_4541.jpg" dur={b.dur} from={[3.2, -8, -30]} to={[2.75, -6, -30]} grade="natural" halation={0.15} />
      </AbsoluteFill>
      {/* a ball rolls slowly in across the clay and settles — continuity into the court */}
      {f > b.dur * 0.45 && (() => {
        const q = interpolate(f, [b.dur * 0.45, b.dur], [0, 1], { ...clamp, easing: silk });
        const x = -120 + q * 1180;
        return <TennisBall w={1920} h={1080} x={x} y={760} rot={[0, 0, -x / 70]} r={0.62} shadowY={800} />;
      })()}
      <Vignette strength={0.6} />
      <Grain opacity={0.16} />
      <Sfx name="ball_bounce" at={Math.round(b.dur * 0.55)} vol={0.25} />
    </AbsoluteFill>
  );
};

/* ═════════════ ACT 3 — THE COURT (natural, ball impacts = rhythm) ═════════════ */
export const A3Alone: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill>
    <Photo src="personal/IMG_4541.jpg" dur={b.dur} from={[1.02, 0, 0]} to={[1.16, -3, 1]} grade="natural" halation={0.18} />
    <Vignette strength={0.55} />
    <Grain opacity={0.12} />
    <Sfx name="room_tone" at={0} dur={b.dur} vol={fadeVol(b.dur, 0.35, 15, 10)} />
    <Sfx name="footsteps_clay" at={Math.round(b.dur * 0.15)} dur={Math.round(b.dur * 0.6)} vol={fadeVol(Math.round(b.dur * 0.6), 0.18, 10, 20)} />
  </AbsoluteFill>
);

/** CUT on impact: forehand, ball frozen mid-air, micro push (speed ramp: fast in, slow out). */
export const A3Forehand: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const s = 1.0 + 0.06 * silk(Math.min(1, f / 8)) + 0.03 * (f / b.dur);
  const flash = interpolate(f, [0, 3], [0.55, 0], clamp);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: '18% 42%' }}>
        <Photo src="personal/IMG_4532.jpg" dur={b.dur} from={[1, 0, 0]} to={[1, 0, 0]} grade="natural" halation={0.2} />
        {/* glow on the frozen ball */}
        <div style={{ position: 'absolute', left: '18%', top: '42.5%', width: 120, height: 120, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: 'radial-gradient(circle, rgba(230,255,120,0.35), rgba(0,0,0,0) 65%)', mixBlendMode: 'screen' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `rgba(255,255,255,${flash})` }} />
      <Vignette strength={0.5} />
      <Grain opacity={0.12} />
      <Sfx name="ball_impact" at={0} vol={1} />
    </AbsoluteFill>
  );
};

/** [PH] practice clips — stand-in: real detail crops from Malek's own court photos, cut on impacts. */
const CROPS: { src: string; c: [number, number, number] }[] = [
  { src: 'personal/IMG_4532.jpg', c: [3.2, -3, 22] }, // hands + racket
  { src: 'personal/IMG_4532.jpg', c: [3.4, -10, -24] }, // shoes on clay
  { src: 'personal/IMG_4532.jpg', c: [4.2, 32, 7.5] }, // the ball
  { src: 'personal/IMG_4541.jpg', c: [2.6, -10, 5] }, // alone, waiting
  { src: 'personal/IMG_4532.jpg', c: [2.6, -25, -40] }, // court line
];
export const A3Practice: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const n = CROPS.length, seg = b.dur / n;
  const i = Math.min(n - 1, Math.floor(f / seg));
  const local = f - i * seg;
  const c = CROPS[i];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${1 + 0.04 * silk(Math.min(1, local / 6))})` }}>
        <Photo key={i} src={c.src} dur={seg} from={[c.c[0], c.c[1], c.c[2]]} to={[c.c[0] * 1.05, c.c[1], c.c[2]]} grade="natural" halation={0.2} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `rgba(255,255,255,${interpolate(local, [0, 2], [0.25, 0], clamp)})` }} />
      <Vignette strength={0.55} />
      <Grain opacity={0.16} />
      <PHTag label="practice footage · stand-in: crops of your court photos" />
      {CROPS.map((_, k) => <Sfx key={k} name={k % 2 ? 'ball_bounce' : 'ball_impact'} at={Math.round(k * seg)} vol={k % 2 ? 0.6 : 0.85} />)}
    </AbsoluteFill>
  );
};

/** Ball → circular wipe: a real-physics 3D ball flies at camera, its silhouette becomes the iris into Act 4. */
export const A3Wipe: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, b.dur], [0, 1], { ...clamp, easing: slowIn });
  const x = 300 + 660 * p, y = 380 + 160 * p - 200 * Math.sin(p * Math.PI) * 0.6;
  const r = 0.25 + 9 * Math.pow(p, 2.4);
  const trail = Array.from({ length: 8 }, (_, k) => { const q = Math.max(0, p - k * 0.03); return { x: 300 + 660 * q, y: 380 + 160 * q - 120 * Math.sin(q * Math.PI) }; }).reverse();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: 1 - p }}>
        <Photo src="personal/IMG_4532.jpg" dur={b.dur} from={[1.09, 0, 0]} to={[1.12, 0, 0]} grade="natural" halation={0.1} extraFilter={`brightness(${1 - p * 0.6})`} />
      </AbsoluteFill>
      <TennisBall w={1920} h={1080} x={x} y={y} rot={[f * 0.35, f * 0.2, 0]} r={r} trail={trail} />
      <Sfx name="whoosh_rise" at={0} vol={0.6} />
      <Sfx name="treadmill" at={b.dur - 10} dur={20} vol={(x) => interpolate(x, [0, 20], [0, 0.3], clamp)} />
    </AbsoluteFill>
  );
};

/* ═════════════ ACT 4 — THE WORK NOBODY SEES ═════════════ */
export const A4Tread: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const iris = interpolate(f, [0, 14], [0, 120], { ...clamp, easing: silk });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ clipPath: `circle(${iris}% at 50% 50%)` }}>
        <Photo src="personal/IMG_6423.jpg" dur={b.dur} from={[1.0, 0, -18]} to={[1.12, 0, -20]} grade="natural" halation={0.15} pos="50% 70%" extraFilter="saturate(0.8)" />
      </AbsoluteFill>
      <Vignette strength={0.65} />
      <Grain opacity={0.15} />
      <Sfx name="treadmill" at={0} dur={b.dur} vol={fadeVol(b.dur, 0.45, 4, 6)} />
    </AbsoluteFill>
  );
};

/** Match cut: footstep rhythm → key presses on the same beat. [PH] keyboard macro, built in code (no stock, no AI). */
export const A4Keys: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const rows = [14, 14, 13, 12, 8];
  const beatF = 30 * 60 / 164; // same tempo as the treadmill footsteps
  const pressedIdx = (k: number) => Math.floor(rand(Math.floor(f / beatF) * 3 + k) * 60);
  const pressT = (f % beatF) / beatF;
  const down = pressT < 0.35 ? 1 - pressT / 0.35 : 0;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 40% 30%, #1d1c22, #050506 70%)', perspective: 900 }}>
      <div style={{ position: 'absolute', left: '50%', top: '58%', transform: `translate(-50%,-50%) rotateX(52deg) rotateZ(-8deg) scale(${1.25 + f * 0.0015})`, transformStyle: 'preserve-3d' }}>
        {rows.map((n, r) => (
          <div key={r} style={{ display: 'flex', gap: 10, marginBottom: 10, marginLeft: r * 22 }}>
            {Array.from({ length: n }).map((_, c) => {
              const idx = r * 14 + c; const hit = idx === pressedIdx(0) || idx === pressedIdx(1);
              const w = r === 4 && c === 3 ? 360 : 74;
              return <div key={c} style={{ width: w, height: 70, borderRadius: 10, background: 'linear-gradient(#2a2a30,#17171b)', boxShadow: hit && down ? `0 1px 0 #000, 0 0 30px rgba(227,23,55,${0.35 * down})` : '0 8px 0 #0b0b0d, 0 10px 20px rgba(0,0,0,0.6)', transform: `translateY(${hit ? 6 * down : 0}px)`, border: '1px solid rgba(255,255,255,0.05)' }} />;
            })}
          </div>
        ))}
      </div>
      {/* shallow depth of field */}
      <AbsoluteFill style={{ backdropFilter: 'blur(6px)', WebkitMaskImage: 'linear-gradient(180deg, black 0%, transparent 38%, transparent 70%, black 100%)', maskImage: 'linear-gradient(180deg, black 0%, transparent 38%, transparent 70%, black 100%)' }} />
      <Vignette strength={0.7} />
      <Grain opacity={0.14} />
      <PHTag label="hands typing · code-built stand-in" />
      <Sfx name="keyboard" at={0} dur={b.dur} vol={fadeVol(b.dur, 0.5, 2, 8)} />
    </AbsoluteFill>
  );
};

/** [PH] maths/physics notes + German vocabulary on a notebook at night (typographic stand-in, built in code). */
const NOTES = ['F = m · a', 'v = Δx / Δt', '∫ 2x dx = x² + C', 'der Anfang — the beginning', 'lernen — to learn', 'noch nicht — not yet'];
export const A4Notes: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const per = b.dur / (NOTES.length + 1);
  return (
    <AbsoluteFill style={{ background: '#050505', perspective: 1400 }}>
      <div style={{ position: 'absolute', left: '50%', top: '52%', width: 1100, height: 760, transform: `translate(-50%,-50%) rotateX(28deg) rotateZ(-4deg) scale(${1.05 + f * 0.001})`, background: '#efe9dc', boxShadow: '0 60px 120px rgba(0,0,0,0.9)', backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 58px, rgba(70,110,170,0.35) 58px 60px)', backgroundPosition: '0 70px' }}>
        <div style={{ position: 'absolute', left: 110, top: 0, bottom: 0, width: 2, background: 'rgba(200,60,60,0.45)' }} />
        {NOTES.map((t, i) => {
          const s = per * (i + 0.4); const k = interpolate(f, [s, s + per * 0.9], [0, 1], clamp);
          return <div key={i} style={{ position: 'absolute', left: 150, top: 82 + i * 120, fontFamily: FONT.serif, fontStyle: 'italic', fontSize: 52, color: '#1e2a44', whiteSpace: 'nowrap', clipPath: `inset(0 ${100 - k * 100}% 0 0)` }}>{t}</div>;
        })}
      </div>
      {/* desk lamp pool of light */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 45% 55% at 42% 45%, rgba(255,210,150,0.0) 0%, rgba(0,0,0,0.78) 100%)' }} />
      <Vignette strength={0.6} />
      <Grain opacity={0.16} />
      <PHTag label="study notes / German vocabulary · code-built stand-in" />
      <Sfx name="pen" at={4} vol={0.35} />
      <Sfx name="clock_tick" at={0} dur={b.dur} vol={0.35} />
      <Sfx name="paper" at={b.dur - 20} vol={0.3} />
    </AbsoluteFill>
  );
};

export const A4Gym: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill>
    <Void tint="255,200,150" />
    <Print src="personal/411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpg" w={600} h={800} dur={b.dur} grade="warm" cam={{ from: [0.95, 0, 0, 0], to: [1.06, 0, -10, 0] }} rot={[2, 8, 1]} />
    <Vignette strength={0.65} />
    <Grain opacity={0.13} />
  </AbsoluteFill>
);

/* ═════════════ ACT 5 — A MOMENT OF RECOGNITION ═════════════ */
/** Present-day mirror print: slow push from the red tie upward. Face stays out of frame (Device D); phone case artwork blurred. */
export const A5RedTie: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill>
    <Void tint="255,215,190" />
    <Print src="personal/present_mirror_redtie.jpg" w={420} h={1339} dur={b.dur} grade="natural" cam={{ from: [1.75, 0, 120, 0], to: [1.95, 0, 420, 0] }} rot={[1, -6, 0]} border={14}>
      {/* blur the phone-case artwork (brief 5.1) */}
      <div style={{ position: 'absolute', left: '68%', top: '25%', width: '28%', height: '18%', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', borderRadius: 12 }} />
    </Print>
    {/* Device D: the face is held back — keep the top of frame in darkness */}
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #000 0%, #000 14%, rgba(0,0,0,0) 34%)' }} />
    <Vignette strength={0.6} />
    <Grain opacity={0.12} />
  </AbsoluteFill>
);

/** Start tight on the plaque, slow pull-out to the full frame. Music lifts; faint applause. */
export const A5Plaque: React.FC<{ b: Beat }> = ({ b }) => (
  <AbsoluteFill>
    <Photo src="personal/DSC_6327.jpg" dur={b.dur} from={[3.4, -4, 7]} to={[1.04, 0, 0]} grade="natural" halation={0.28} ease={silk} />
    <Vignette strength={0.55} />
    <Grain opacity={0.12} />
    <Sfx name="applause" at={0} dur={b.dur} vol={fadeVol(b.dur, 0.12, 20, 10)} />
  </AbsoluteFill>
);

/** Push back into the plaque reflection → the reflection becomes a dark computer screen. */
export const A5Reflect: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const m = interpolate(f, [b.dur * 0.35, b.dur * 0.8], [0, 1], { ...clamp, easing: inOut });
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: 1 - m }}>
        <Photo src="personal/DSC_6327.jpg" dur={b.dur} from={[1.04, 0, 0]} to={[6.5, -4, 7]} grade="natural" halation={0.4} ease={slowIn} />
      </AbsoluteFill>
      {/* the plaque's glassy sheen sweeps → dark monitor glass with a faint cool glow */}
      <AbsoluteFill style={{ opacity: m, background: 'radial-gradient(ellipse 60% 50% at 50% 50%, #0d1420 0%, #04060a 70%, #000 100%)' }}>
        <AbsoluteFill style={{ background: `linear-gradient(115deg, rgba(255,255,255,0) ${20 + m * 40}%, rgba(170,200,255,0.10) ${30 + m * 40}%, rgba(255,255,255,0) ${40 + m * 40}%)` }} />
      </AbsoluteFill>
      <Vignette strength={0.7} />
      <Grain opacity={0.12} />
      <Sfx name="fan_hum" at={Math.round(b.dur * 0.4)} dur={Math.round(b.dur * 0.6) + 30} vol={fadeVol(Math.round(b.dur * 0.6) + 30, 0.3, 20, 1)} />
    </AbsoluteFill>
  );
};
