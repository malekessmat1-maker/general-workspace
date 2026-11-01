import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame } from 'remotion';
import { rand, noise1 } from '../lib';

/** Seeded 35mm grain: pre-baked noise tiles, jittered per frame (deterministic). */
export const Grain: React.FC<{ opacity?: number; scale?: number }> = ({ opacity = 0.16, scale = 1 }) => {
  const f = useCurrentFrame();
  const tile = Math.floor(rand(f * 13) * 8);
  const ox = Math.floor(rand(f * 31 + 1) * 512), oy = Math.floor(rand(f * 17 + 2) * 512);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${staticFile(`vfx/grain_${tile}.png`)})`,
        backgroundPosition: `${ox}px ${oy}px`,
        backgroundSize: `${512 * scale}px`,
        mixBlendMode: 'overlay',
        opacity,
        pointerEvents: 'none',
      }}
    />
  );
};

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.75 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: 'none',
    }}
  />
);

/** Projector flicker: subtle exposure breathing + gate weave offset. */
export const useProjector = (amount = 1) => {
  const f = useCurrentFrame();
  const flick = 1 - amount * 0.07 * rand(f * 3 + 5) - amount * 0.04 * noise1(f / 6, 3);
  const weaveX = amount * (noise1(f / 9, 11) - 0.5) * 3;
  const weaveY = amount * (noise1(f / 7, 17) - 0.5) * 4;
  return { flick, weaveX, weaveY };
};

/** Dust & hair specks on the print (seeded, change every frame like real film). */
export const FilmDust: React.FC<{ amount?: number }> = ({ amount = 1 }) => {
  const f = useCurrentFrame();
  const n = Math.floor(rand(f * 7) * 4 * amount);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: n }).map((_, i) => {
        const r = (k: number) => rand(f * 101 + i * 37 + k);
        const hair = r(5) > 0.8;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${r(1) * 100}%`,
              top: `${r(2) * 100}%`,
              width: hair ? 1.5 : 2 + r(3) * 4,
              height: hair ? 20 + r(4) * 60 : 2 + r(3) * 4,
              borderRadius: hair ? 2 : '50%',
              transform: `rotate(${r(6) * 180}deg)`,
              background: r(7) > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.7)',
              filter: 'blur(0.4px)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const TempVOBurnIn: React.FC = () => (
  <div
    style={{
      position: 'absolute', right: 28, top: 22, fontFamily: '"Geist Mono", monospace', fontSize: 15,
      letterSpacing: 2, color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.35)', padding: '4px 9px',
      borderRadius: 4, background: 'rgba(0,0,0,0.35)', zIndex: 1000,
    }}
  >
    TEMP VO · PREVIEW
  </div>
);
