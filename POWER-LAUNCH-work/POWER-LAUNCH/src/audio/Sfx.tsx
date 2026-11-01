import React from 'react';
import { Audio, Sequence, staticFile, interpolate } from 'remotion';

/** Place a sound at a frame. vol may be a number or a function of the local frame. */
export const Sfx: React.FC<{ name: string; at: number; vol?: number | ((f: number) => number); dur?: number; music?: boolean; startFrom?: number; loop?: boolean }> = ({ name, at, vol = 1, dur, music, startFrom, loop }) => (
  <Sequence from={Math.round(at)} durationInFrames={dur ? Math.round(dur) : undefined} layout="none">
    <Audio src={staticFile(`${music ? 'music' : 'sfx'}/${name}.wav`)} volume={vol as any} startFrom={startFrom} loop={loop} />
  </Sequence>
);

/** fade helper for looped beds: in/out over n frames within a duration */
export const fadeVol = (dur: number, peak: number, fin = 15, fout = 15) => (f: number) =>
  interpolate(f, [0, fin, Math.max(fin + 1, dur - fout), dur], [0, peak, peak, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
