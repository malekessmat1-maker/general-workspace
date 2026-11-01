/** Short re-edits built from the same scenes (not crops of the master). */
import React from 'react';
import { AbsoluteFill, Series, Sequence, Audio, staticFile, interpolate } from 'remotion';
import { beat, type Beat } from './timeline';
import { PlaceCard, NoneFamous, Cairo } from './scenes/Act1';
import { A7Click, A7Shatter, LogoHero } from './scenes/Act7';
import { EndLogo, EndSome } from './scenes/End';
import { A6Hover } from './scenes/Act6';
import { Black } from './components/kit';
import { Sfx } from './audio/Sfx';
import { TempVOBurnIn } from './effects/Film';
import { StoryText } from './components/kit';
import { clamp } from './lib';

const B = (id: string, dur: number): Beat => ({ ...beat(id), dur, vo: [] });

/** 10 s teaser — "The Places": two fast cards → NONE OF THEM… → CAIRO. 2026. No VO. */
export const TEASER10_FRAMES = 300;
export const Teaser10: React.FC<{ showFounders: boolean }> = ({ showFounders }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Series>
      <Series.Sequence durationInFrames={75}><PlaceCard b={B('A1_garage', 75)} kind="garage" showFounders={showFounders} first /></Series.Sequence>
      <Series.Sequence durationInFrames={70}><PlaceCard b={B('A1_warehouse', 70)} kind="warehouse" showFounders={showFounders} /></Series.Sequence>
      <Series.Sequence durationInFrames={60}><NoneFamous b={B('A1_none', 60)} showFounders={showFounders} /></Series.Sequence>
      <Series.Sequence durationInFrames={95}><Cairo b={B('A1_cairo', 95)} /></Series.Sequence>
    </Series>
  </AbsoluteFill>
);

/** 6 s logo reveal — click → shatter → POWER + sonic logo. */
export const LOGO6_FRAMES = 180;
export const LogoReveal6: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Series>
      <Series.Sequence durationInFrames={30}><A7Click b={B('A7_click', 30)} clickAt={14} /></Series.Sequence>
      <Series.Sequence durationInFrames={80}><A7Shatter b={B('A7_shatter', 80)} /></Series.Sequence>
      <Series.Sequence durationInFrames={70}><EndLogo b={B('END_logo', 70)} /></Series.Sequence>
    </Series>
  </AbsoluteFill>
);

/** 15 s teaser — "The button I never clicked": hover on Publish (cut) → hover on Deploy, longer (cut) → line → POWER · CHAPTER 01. */
export const TEASER15_FRAMES = 450;
export const Teaser15: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Series>
      <Series.Sequence durationInFrames={110}><A6Hover b={B('A6_hover1', 110)} n={1} src="era/era_create.jpg" label="Publish" title="Publish project?" /></Series.Sequence>
      <Series.Sequence durationInFrames={20}><Black /></Series.Sequence>
      <Series.Sequence durationInFrames={140}><A6Hover b={B('A6_hover2', 140)} n={2} src="era/era_earlyaccess.jpg" label="Deploy" title="Deploy to production?" /></Series.Sequence>
      <Series.Sequence durationInFrames={95}><EndSome b={B('END_some', 95)} /></Series.Sequence>
      <Series.Sequence durationInFrames={85}>
        <AbsoluteFill style={{ background: '#000' }}>
          <AbsoluteFill style={{ transform: 'translateY(-40px) scale(0.85)' }}><LogoHero /></AbsoluteFill>
          <StoryText text="CHAPTER 01" start={18} size={22} y="66%" spacing={12} color="rgba(255,255,255,0.7)" />
          <Sfx name="sonic_logo" at={0} vol={1} />
        </AbsoluteFill>
      </Series.Sequence>
    </Series>
  </AbsoluteFill>
);
