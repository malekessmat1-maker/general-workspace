/**
 * OPENING — "THE SLIT" (0:00–0:06 · 180f @30fps)
 * Black → 2px line of light → cracks to a sliver with founders strobing →
 * heartbeat: snaps to a 9:16 window → heartbeat: tilts in 3D, camera pushes through to 16:9 →
 * light burst → lands inside the B&W garage (Act 1).
 * Also reused (reversed config) for the closing bookend with Malek's own moments.
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, lerp, noise1, rand, silk, slowIn, inOut } from '../lib';
import { Grain, Vignette, FilmDust } from '../effects/Film';
import { PlaceRoom } from '../components/PlaceRoom';
import { Sfx, fadeVol } from '../audio/Sfx';

export const OPENING_FRAMES = 180;

// Timeline anchors (frames)
const T = { line: 8, crack: 36, hb1: 75, hb2: 120, burst: 156, land: 165 };

export type StrobeItem = { src: string; pos?: string };
import assets from '../data/assets.json';
// Founder stills (Device A2). Any founder whose licensed photo isn't on disk yet — or the ad-safe
// variant (showFounders=false) — falls back to that founder's Places room (Device A).
const FOUNDERS = [
  { key: 'jobs_1984', pos: '50% 30%', place: 'places/garage.jpg' },
  { key: 'gates_1977', pos: '50% 35%', place: 'places/office.jpg' },
  { key: 'zuckerberg_2005', pos: '50% 30%', place: 'places/dorm.jpg' },
  { key: 'musk_2006', pos: '50% 30%', place: 'places/warehouse.jpg' },
];
export const founderStrobe = (showFounders: boolean): StrobeItem[] =>
  FOUNDERS.map((f) => (showFounders && (assets.founders as Record<string, boolean>)[f.key]
    ? { src: `founders/${f.key}.jpg`, pos: f.pos }
    : { src: f.place, pos: `${45 + Math.round(rand(f.key.length) * 10)}% 50%` }));

/** Deterministic strobe schedule: photo index per frame (or -1 for a black frame). */
const strobeIndex = (f: number, start: number, n: number) => {
  if (f < start) return -1;
  // fast (2–3 frames each) until hb1, then slower (4–5 frames) until hb2
  let t = start, i = 0, k = 0;
  while (t <= f) {
    const slow = t >= T.hb1;
    const len = slow ? 4 + Math.floor(rand(k * 7 + 3) * 2) : 2 + Math.floor(rand(k * 5 + 1) * 2);
    const gap = !slow && rand(k * 11) > 0.72 ? 1 : 0; // occasional black frame between flashes
    if (f < t + len) return i % n;
    if (f < t + len + gap) return -1;
    t += len + gap; i++; k++;
  }
  return i % n;
};

/** Window size (px) over time. */
const windowSize = (f: number, W: number, H: number) => {
  // line
  let w = 2, h = 0;
  h = interpolate(f, [T.line, T.line + 18], [0, 700], { ...clamp, easing: silk });
  // breathing before the crack
  if (f >= T.line + 6 && f < T.crack) w = 2 + 1.2 * Math.sin((f - T.line) / 3) ** 2;
  // crack open to a sliver with nervous jitter
  if (f >= T.crack) {
    const base = interpolate(f, [T.crack, T.crack + 3, T.crack + 14], [3, 34, 64], { ...clamp, easing: silk });
    w = base + (f < T.hb1 ? (noise1(f / 1.5, 9) - 0.5) * 10 : 0);
    h = 700 + interpolate(f, [T.crack, T.hb1], [0, 40], clamp);
  }
  // heartbeat 1 → 9:16 snap (6 frames, expo-out, slight overshoot-free)
  if (f >= T.hb1) {
    const s = interpolate(f, [T.hb1, T.hb1 + 6], [0, 1], { ...clamp, easing: silk });
    const tw = 860 * 9 / 16, th = 860;
    w = 64 + (tw - 64) * s; h = 740 + (th - 740) * s;
    const breathe = interpolate(f, [T.hb1 + 6, T.hb2], [1, 1.035], clamp);
    w *= breathe; h *= breathe;
  }
  // heartbeat 2 → expand to fill 16:9 (accelerating into the push)
  if (f >= T.hb2) {
    const s = interpolate(f, [T.hb2, T.burst], [0, 1], { ...clamp, easing: Easing2 });
    const w0 = (860 * 9 / 16) * 1.035, h0 = 860 * 1.035;
    w = w0 + (W * 1.02 - w0) * s; h = h0 + (H * 1.02 - h0) * s;
  }
  return { w, h };
};
// accelerate then settle (fast into the burst)
const Easing2 = (t: number) => (t < 0.55 ? 0.35 * Math.pow(t / 0.55, 2.2) : 0.35 + 0.65 * silk((t - 0.55) / 0.45));

export const SlitContent: React.FC<{ f: number; items: StrobeItem[]; grade?: 'bw' | 'warm' }> = ({ f, items, grade = 'bw' }) => {
  const idx = strobeIndex(f, T.crack + 1, items.length);
  if (idx < 0) return <AbsoluteFill style={{ background: '#000' }} />;
  const it = items[idx];
  const kick = 1.08 + rand(f * 3) * 0.04; // each flash lands at a slightly different scale
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Img
        src={staticFile(it.src)}
        style={{
          width: '100%', height: '100%', objectFit: 'cover', objectPosition: it.pos ?? '50% 35%',
          transform: `scale(${kick})`,
          filter: grade === 'bw' ? 'grayscale(1) contrast(1.45) brightness(1.08)' : 'sepia(0.35) saturate(0.9) contrast(1.2)',
        }}
      />
    </AbsoluteFill>
  );
};

/** Sound: hum on the line → reverse swell → a click per flash → two heartbeats → whoosh → sub drop + projector. */
export const OpeningAudio: React.FC<{ items: number }> = ({ items }) => {
  const clicks: number[] = [];
  let prev = -1;
  for (let f = T.crack + 1; f < T.hb2 + 14; f++) { const i = strobeIndex(f, T.crack + 1, items); if (i >= 0 && i !== prev) clicks.push(f); prev = i; }
  return (<>
    <Sfx name="hum" at={T.line} dur={T.burst - T.line} vol={fadeVol(T.burst - T.line, 0.22, 10, 6)} />
    <Sfx name="reverse_swell" at={T.crack - 46} vol={0.5} />
    {clicks.map((c, i) => <Sfx key={c} name={c >= T.hb1 ? 'click' : 'click_soft'} at={c} vol={0.28 + 0.1 * (i % 2)} dur={8} />)}
    <Sfx name="heartbeat" at={T.hb1 - 1} vol={1} />
    <Sfx name="heartbeat" at={T.hb2 - 1} vol={1} />
    <Sfx name="whoosh_rise" at={T.burst - 36} vol={0.55} />
    <Sfx name="sub_drop" at={T.burst} vol={1} />
    <Sfx name="projector" at={T.land} vol={fadeVol(400, 0.22, 20, 30)} dur={400} />
  </>);
};

export const Opening: React.FC<{ items?: StrobeItem[]; showFounders?: boolean; withAudio?: boolean }> = ({ items, showFounders = true, withAudio = true }) => {
  items = items ?? founderStrobe(showFounders);
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const { w, h } = windowSize(f, W, H);

  // 3D tilt during the push-through: swing to -24° then straighten as we break through
  const rotY = f < T.hb2 ? 0 : interpolate(f, [T.hb2, T.hb2 + 16, T.burst - 2], [0, -24, 0], { ...clamp, easing: inOut });
  const rotX = f < T.hb2 ? 0 : interpolate(f, [T.hb2, T.hb2 + 16, T.burst - 2], [0, 4, 0], { ...clamp, easing: inOut });
  const pushZ = f < T.hb2 ? 0 : interpolate(f, [T.hb2, T.burst], [0, 180], { ...clamp, easing: Easing2 });
  const hbPulse = (at: number) => Math.max(0, 1 - Math.abs(f - at - 2) / 5); // a soft "thump" envelope
  const pulse = Math.max(hbPulse(T.hb1), hbPulse(T.hb2));

  // which content is inside the window
  const garageIn = f >= T.hb2 + 14; // garage appears inside the window during the push
  const garageProgress = interpolate(f, [T.hb2 + 14, OPENING_FRAMES + 120], [0, 0.35], clamp);
  const lampOn = interpolate(f, [T.burst, T.land, T.land + 2, T.land + 4, T.land + 7], [1, 0.55, 1.15, 0.8, 1], clamp); // projector-start flicker on the sub drop

  // edge light: the glow that surrounds the slit (halation + chromatic fringe)
  const glow = f < T.line ? 0 : interpolate(f, [T.line, T.line + 10], [0, 1], clamp) * (0.85 + 0.15 * noise1(f / 2, 4)) * (1 + pulse * 0.8);
  const edgeFade = interpolate(f, [T.burst - 8, T.burst + 2], [1, 0], clamp);
  const hum = noise1(f / 1.2, 77); // electrical hum flicker for the line phase

  // light burst on breakthrough
  const burst = interpolate(f, [T.burst - 4, T.burst, T.burst + 9], [0, 1, 0], { ...clamp, easing: silk });
  // anamorphic streak strength
  const streak = Math.min(1, (glow * 0.35 + pulse * 0.9) * edgeFade + burst);

  const motionBlur = f >= T.hb1 && f < T.hb1 + 4 ? 2.5 : f > T.hb2 + 18 && f < T.burst ? interpolate(f, [T.hb2 + 18, T.burst - 3, T.burst], [0, 3.5, 0], clamp) : 0;
  const isLinePhase = f < T.crack;

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* full-frame garage once we've broken through */}
      {f >= T.burst && (
        <AbsoluteFill style={{ filter: 'grayscale(1) contrast(1.3) brightness(1.05)' }}>
          <PlaceRoom kind="garage" progress={garageProgress} lamp={lampOn} exposure={1.7} />
        </AbsoluteFill>
      )}

      {/* the window / slit */}
      {f >= T.line && f < T.burst + 1 && (
        <AbsoluteFill style={{ perspective: 1400, perspectiveOrigin: '50% 50%' }}>
          <div
            style={{
              position: 'absolute', left: '50%', top: '50%', width: w, height: h,
              transform: `translate(-50%, -50%) translateZ(${pushZ}px) rotateY(${rotY}deg) rotateX(${rotX}deg) scale(${1 + pulse * 0.012})`,
              transformStyle: 'preserve-3d',
              overflow: 'hidden',
              background: isLinePhase ? `rgba(255,255,255,${0.88 + 0.12 * hum})` : '#000',
              filter: motionBlur ? `blur(${motionBlur}px)` : undefined,
              boxShadow: [
                `0 0 ${18 + 40 * glow}px ${2 + 6 * glow}px rgba(255,255,255,${0.35 * glow * edgeFade})`, // halation
                `-${2 + 4 * pulse}px 0 0 0 rgba(255,40,60,${0.55 * glow * edgeFade})`, // chromatic fringe (red, left)
                `${2 + 4 * pulse}px 0 0 0 rgba(60,200,255,${0.5 * glow * edgeFade})`, // (cyan, right)
                `0 0 ${120 + 120 * pulse}px ${20}px rgba(255,236,210,${0.12 * glow * edgeFade})`, // wide bloom
              ].join(','),
            }}
          >
            {!isLinePhase && !garageIn && (
              <div style={{ position: 'absolute', left: '50%', top: '50%', width: 860 * 9 / 16 * 1.05, height: 900, transform: 'translate(-50%,-50%)' }}>
                <SlitContent f={f} items={items} />
              </div>
            )}
            {garageIn && (
              <div style={{ position: 'absolute', left: '50%', top: '50%', width: W, height: H, transform: 'translate(-50%,-50%)', filter: 'grayscale(1) contrast(1.3) brightness(1.05)' }}>
                <PlaceRoom kind="garage" progress={garageProgress} lamp={0.9 + 0.1 * rand(f)} exposure={1.7} />
              </div>
            )}
            {/* inner edge light leak */}
            {!isLinePhase && (
              <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(255,170,110,${0.1 * glow * edgeFade}) 0%, rgba(0,0,0,0) 18%, rgba(0,0,0,0) 82%, rgba(255,150,100,${0.08 * glow * edgeFade}) 100%)`, mixBlendMode: 'screen' }} />
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* anamorphic streak through the centre */}
      {streak > 0.01 && (
        <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 2 + 3 * streak, transform: 'translateY(-50%)', background: `linear-gradient(90deg, rgba(120,170,255,0) 0%, rgba(150,190,255,${0.55 * streak}) 35%, rgba(255,255,255,${0.95 * streak}) 50%, rgba(150,190,255,${0.55 * streak}) 65%, rgba(120,170,255,0) 100%)`, filter: 'blur(1.2px)' }} />
          <div style={{ position: 'absolute', left: '10%', right: '10%', top: '50%', height: 40 * streak, transform: 'translateY(-50%)', background: `radial-gradient(ellipse 50% 50% at 50% 50%, rgba(170,200,255,${0.25 * streak}), rgba(0,0,0,0) 70%)` }} />
        </AbsoluteFill>
      )}

      {/* light leaks bleeding into the black (warm, drifting) */}
      {f >= T.crack && f < T.burst + 10 && (
        <AbsoluteFill style={{ mixBlendMode: 'screen', pointerEvents: 'none', opacity: 0.28 * glow * (1 - burst * 0.5) * edgeFade }}>
          <div style={{ position: 'absolute', left: `${42 - 8 * noise1(f / 20, 2)}%`, top: '18%', width: 520, height: 620, transform: 'translate(-50%,0)', background: 'radial-gradient(ellipse at center, rgba(255,120,40,0.35), rgba(0,0,0,0) 65%)', filter: 'blur(30px)' }} />
          <div style={{ position: 'absolute', left: `${58 + 8 * noise1(f / 23, 5)}%`, top: '30%', width: 420, height: 520, transform: 'translate(-50%,0)', background: 'radial-gradient(ellipse at center, rgba(255,60,80,0.25), rgba(0,0,0,0) 65%)', filter: 'blur(40px)' }} />
        </AbsoluteFill>
      )}

      {/* light burst on breakthrough + lens warp ring */}
      {burst > 0.01 && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, rgba(255,250,240,${burst}) 0%, rgba(255,240,225,${0.6 * burst}) 30%, rgba(0,0,0,0) 80%)`, mixBlendMode: 'screen' }} />
          <AbsoluteFill style={{ boxShadow: `inset 0 0 ${260 * burst}px ${60 * burst}px rgba(0,0,0,${0.8 * burst})` }} />
        </AbsoluteFill>
      )}

      {/* landing: sub drop shake (2 frames) handled by small offset on the whole frame via vignette pulse */}
      <Vignette strength={f >= T.burst ? 0.62 : 0.5} />
      <Grain opacity={f < T.line ? 0.05 : f >= T.burst ? 0.2 : 0.12} />
      {f >= T.burst && <FilmDust amount={1} />}
      {withAudio && <OpeningAudio items={items.length} />}
    </AbsoluteFill>
  );
};
