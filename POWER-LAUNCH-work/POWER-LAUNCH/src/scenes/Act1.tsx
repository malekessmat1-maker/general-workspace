import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { PlaceRoom, PlaceKind } from '../components/PlaceRoom';
import { Typewriter, Black } from '../components/kit';
import { Grain, Vignette, FilmDust, useProjector } from '../effects/Film';
import { TennisBall } from '../components/Hero3D';
import { Sfx, fadeVol } from '../audio/Sfx';
import { clamp, silk, rand, FONT } from '../lib';
import assets from '../data/assets.json';
import type { Beat } from '../timeline';

export const FOUNDER: Record<PlaceKind, { key: string; name: string; aspect: number; card: string; ambience: string }> = {
  garage: { key: 'jobs_1984', name: 'STEVE JOBS', aspect: 959 / 1439, card: 'A GARAGE. LOS ALTOS. 1976.', ambience: 'room_tone' },
  office: { key: 'gates_1977', name: 'BILL GATES', aspect: 640 / 443, card: 'AN OFFICE. ALBUQUERQUE. 1975.', ambience: 'fan_hum' },
  dorm: { key: 'zuckerberg_2005', name: 'MARK ZUCKERBERG', aspect: 453 / 604, card: 'A DORM ROOM. CAMBRIDGE. 2004.', ambience: 'room_tone' },
  warehouse: { key: 'musk_2006', name: 'ELON MUSK', aspect: 1280 / 1004, card: 'A WAREHOUSE. EL SEGUNDO. 2002.', ambience: 'room_tone' },
};
export const hasFounder = (k: PlaceKind) => (assets.founders as Record<string, boolean>)[FOUNDER[k].key];

/** One Places card: original B&W 3D room, slow dolly, typewriter card; the real founder print fades into the lamp light. */
export const PlaceCard: React.FC<{ b: Beat; kind: PlaceKind; showFounders: boolean; first?: boolean }> = ({ b, kind, showFounders, first }) => {
  const f = useCurrentFrame();
  const fd = FOUNDER[kind];
  const withPrint = showFounders && hasFounder(kind);
  const { flick, weaveX, weaveY } = useProjector(1);
  const progress = interpolate(f, [0, b.dur], [first ? 0.35 : 0, first ? 1 : 0.85], clamp);
  const printO = interpolate(f, [b.dur * 0.38, b.dur * 0.62], [0, 1], { ...clamp, easing: silk });
  const fadeIn = first ? 1 : interpolate(f, [0, 8], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ filter: `grayscale(1) contrast(1.3) brightness(${1.05 * flick})`, transform: `translate(${weaveX}px, ${weaveY}px) scale(1.01)`, opacity: fadeIn }}>
        <PlaceRoom kind={kind} progress={progress} exposure={1.6} print={withPrint ? { src: staticFile(`founders/${fd.key}.jpg`), aspect: fd.aspect, opacity: printO } : null} />
      </AbsoluteFill>
      <Typewriter text={fd.card} start={first ? 4 : 6} cps={18} size={40} y="80%" sub={withPrint ? fd.name : undefined} subAt={Math.round(b.dur * 0.6)} />
      <Vignette strength={0.7} />
      <Grain opacity={0.22} />
      <FilmDust />
      <Sfx name={fd.ambience} at={0} dur={b.dur} vol={fadeVol(b.dur, kind === 'office' ? 0.35 : 0.25, 6, 6)} />
      {kind === 'warehouse' && <Sfx name="whoosh" at={Math.round(b.dur * 0.5)} vol={0.15} />}
    </AbsoluteFill>
  );
};

const STILL: Record<PlaceKind, string> = { garage: 'places/garage.jpg', office: 'places/office.jpg', dorm: 'places/dorm.jpg', warehouse: 'places/warehouse.jpg' };

/** 4-frame flash of all four prints side by side → black → NONE OF THEM WERE FAMOUS YET. Projector runs out. */
export const NoneFamous: React.FC<{ b: Beat; showFounders: boolean }> = ({ b, showFounders }) => {
  const f = useCurrentFrame();
  const kinds: PlaceKind[] = ['garage', 'office', 'dorm', 'warehouse'];
  const flash = f < 4;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {flash && (
        <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34, filter: 'grayscale(1) contrast(1.4)' }}>
          {kinds.map((k) => (
            <div key={k} style={{ width: 340, height: 440, background: '#e6e0d3', padding: 12, boxShadow: '0 30px 60px rgba(0,0,0,0.8)', transform: `rotate(${(rand(k.length) - 0.5) * 4}deg)` }}>
              <Img src={staticFile(showFounders && hasFounder(k) ? `founders/${FOUNDER[k].key}.jpg` : STILL[k])} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          ))}
        </AbsoluteFill>
      )}
      <Typewriter text="NONE OF THEM WERE FAMOUS YET." start={12} cps={20} size={42} />
      <Grain opacity={0.15} />
      <Sfx name="projector" at={0} dur={14} vol={(x) => interpolate(x, [0, 14], [0.25, 0], clamp)} />
      <Sfx name="click" at={0} vol={0.4} dur={10} />
    </AbsoluteFill>
  );
};

/** Hard cut. Black. A tennis ball drops into frame, bounces once, rolls off. A BEDROOM. CAIRO. 2026. (one clean key-strike) */
export const Cairo: React.FC<{ b: Beat }> = ({ b }) => {
  const f = useCurrentFrame();
  const W = 1920, H = 1080, floor = 820, r = 0.55;
  // deterministic physics: drop under gravity, one bounce (restitution 0.5), then roll off right
  const g = 2600; // px/s²
  const t = f / 30;
  const y0 = -120, t1 = Math.sqrt((2 * (floor - y0)) / g); // first contact
  const v1 = g * t1 * 0.5, t2 = t1 + (2 * v1) / g; // bounce apex & second contact
  let y: number, x: number;
  if (t < t1) { y = y0 + 0.5 * g * t * t; x = 1060; }
  else if (t < t2) { const u = t - t1; y = floor - (v1 * u - 0.5 * g * u * u); x = 1060 + u * 220; }
  else { y = floor; x = 1060 + (t2 - t1) * 220 + (t - t2) * 520; }
  const rot: [number, number, number] = [t * 1.5, 0.4, -(x - 1060) / 60];
  const textAt = Math.round(t1 * 30) + 10;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <TennisBall w={W} h={H} x={x} y={y - 34} rot={rot} r={r} shadowY={floor + 26} />
      {f >= textAt && <div style={{ position: 'absolute', left: 0, right: 0, top: '42%', textAlign: 'center', fontFamily: FONT.type, fontSize: 44, letterSpacing: 7, color: '#f2efe8', textShadow: '0 0 20px rgba(255,240,220,0.35)', filter: `blur(${interpolate(f, [textAt, textAt + 5], [3, 0], clamp)}px)` }}>A BEDROOM. CAIRO. 2026.</div>}
      <Vignette strength={0.6} />
      <Grain opacity={0.12} />
      <Sfx name="ball_bounce" at={Math.round(t1 * 30)} vol={0.9} />
      <Sfx name="ball_bounce" at={Math.round(t2 * 30)} vol={0.45} />
      <Sfx name="keystrike" at={textAt} vol={0.7} />
      <Sfx name="room_tone" at={textAt} dur={b.dur - textAt + 30} vol={fadeVol(b.dur - textAt + 30, 0.3, 10, 20)} />
    </AbsoluteFill>
  );
};

export const Silence: React.FC = () => <Black />;
