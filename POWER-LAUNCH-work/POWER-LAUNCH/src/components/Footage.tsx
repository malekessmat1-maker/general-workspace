import React from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile } from 'remotion';
import footage from '../data/footage.json';
import { Grain, Vignette } from '../effects/Film';

/** If the real clip for `shot` has been swapped in (npm run swap), play it; otherwise show the stand-in. */
export const Footage: React.FC<{ shot: string; filter?: string; volume?: number; children: React.ReactNode }> = ({ shot, filter = 'saturate(0.92) contrast(1.1)', volume = 0.35, children }) => {
  const f = (footage as Record<string, { file: string }>)[shot];
  if (!f) return <>{children}</>;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <OffthreadVideo src={staticFile(f.file)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter }} volume={volume} />
      <Vignette strength={0.55} />
      <Grain opacity={0.12} />
    </AbsoluteFill>
  );
};
