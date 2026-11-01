/**
 * POWER — THE BEGINNING OF SOMETHING · main film (16:9).
 * Beat order and timing come from src/timeline.ts (VO-driven). showFounders=false → the _ADSAFE variant.
 */
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { TIMELINE, beat, span, voFile, allVoFinal, type Beat } from './timeline';
import { Opening } from './scenes/Opening';
import { PlaceCard, NoneFamous, Cairo, Silence } from './scenes/Act1';
import { A2Child, A2Cert, A2Clay, A3Alone, A3Forehand, A3Practice, A3Wipe, A4Tread, A4Keys, A4Notes, A4Gym, A5RedTie, A5Plaque, A5Reflect } from './scenes/Acts2to5';
import { A6Scroll, A6Hover, A6Tabs, A6Close } from './scenes/Act6';
import { A7ButThis, A7Decide, A7Click, A7Shatter, A7Face, A7Type, A7BA, A7Services, A7Work, A7Logo } from './scenes/Act7';
import { EndSome, EndWill, EndLogo, EndOurs, EndUrl, EndSlit } from './scenes/End';
import { TempVOBurnIn } from './effects/Film';
import { Footage } from './components/Footage';
import { clamp } from './lib';

export type FilmProps = { showFounders: boolean; burnInTempVO: boolean };

const scene = (b: Beat, p: FilmProps): React.ReactNode => {
  switch (b.id) {
    case 'OPEN': return <Opening showFounders={p.showFounders} />;
    case 'A1_garage': return <PlaceCard b={b} kind="garage" showFounders={p.showFounders} first />;
    case 'A1_office': return <PlaceCard b={b} kind="office" showFounders={p.showFounders} />;
    case 'A1_dorm': return <PlaceCard b={b} kind="dorm" showFounders={p.showFounders} />;
    case 'A1_warehouse': return <PlaceCard b={b} kind="warehouse" showFounders={p.showFounders} />;
    case 'A1_none': return <NoneFamous b={b} showFounders={p.showFounders} />;
    case 'A1_silence': return <Silence />;
    case 'A1_cairo': return <Cairo b={b} />;
    case 'A2_child': return <A2Child b={b} />;
    case 'A2_cert': return <A2Cert b={b} />;
    case 'A2_clay': return <A2Clay b={b} />;
    case 'A3_alone': return <A3Alone b={b} />;
    case 'A3_forehand': return <A3Forehand b={b} />;
    case 'A3_practice': return <Footage shot="ACT3_practice"><A3Practice b={b} /></Footage>;
    case 'A3_wipe': return <A3Wipe b={b} />;
    case 'A4_tread': return <A4Tread b={b} />;
    case 'A4_keys': return <Footage shot="ACT4_typing"><A4Keys b={b} /></Footage>;
    case 'A4_notes': return <Footage shot="ACT4_notes"><A4Notes b={b} /></Footage>;
    case 'A4_gym': return <A4Gym b={b} />;
    case 'A5_redtie': return <A5RedTie b={b} />;
    case 'A5_plaque': return <A5Plaque b={b} />;
    case 'A5_reflect': return <A5Reflect b={b} />;
    case 'A6_scroll': return <Footage shot="ACT6_scroll" filter="saturate(0.6) brightness(0.9)"><A6Scroll b={b} /></Footage>;
    case 'A6_hover1': return <Footage shot="ACT6_hover_publish" filter="saturate(0.6) brightness(0.9)"><A6Hover b={b} n={1} src="era/era_create.jpg" label="Publish" title="Publish project?" /></Footage>;
    case 'A6_tabs': return <Footage shot="ACT6_tabs" filter="saturate(0.6) brightness(0.9)"><A6Tabs b={b} /></Footage>;
    case 'A6_hover2': return <Footage shot="ACT6_hover_deploy" filter="saturate(0.6) brightness(0.9)"><A6Hover b={b} n={2} src="era/era_earlyaccess.jpg" label="Deploy" title="Deploy to production?" lowThird="SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD." /></Footage>;
    case 'A6_close': return <Footage shot="ACT6_close" filter="saturate(0.6) brightness(0.9)"><A6Close b={b} /></Footage>;
    case 'A6_silence': case 'A6_line': return <Silence />;
    case 'A7_butthis': return <A7ButThis b={b} />;
    case 'A7_decide': return <A7Decide b={b} />;
    case 'A7_click': return <Footage shot="ACT7_click"><A7Click b={b} clickAt={b.vo[0] ? b.vo[0].at + 2 : 8} /></Footage>;
    case 'A7_shatter': return <A7Shatter b={b} />;
    case 'A7_face': return <Footage shot="ACT7_face"><A7Face b={b} /></Footage>;
    case 'A7_type': return <A7Type b={b} />;
    case 'A7_ba': return <A7BA b={b} />;
    case 'A7_services': return <A7Services b={b} />;
    case 'A7_work': return <A7Work b={b} />;
    case 'A7_logo': return <A7Logo b={b} />;
    case 'END_drop': return <Silence />;
    case 'END_some': return <EndSome b={b} />;
    case 'END_will': return <EndWill b={b} />;
    case 'END_logo': return <EndLogo b={b} />;
    case 'END_ours': return <EndOurs b={b} />;
    case 'END_founded': return <EndOurs b={b} hold />;
    case 'END_url': return <EndUrl b={b} showFounders={p.showFounders} />;
    case 'END_slit': return <EndSlit b={b} />;
  }
  return null;
};

/** Music: original cues, placed by act. Two full dropouts (end of Act 6, before the end card). */
const Music: React.FC = () => {
  const cue = (name: string, from: number, to: number, peak: number, fin = 30, fout = 30, startFrom = 0) => {
    const d = to - from;
    return (
      <Sequence key={name + from} from={from} durationInFrames={d} layout="none">
        <Audio src={staticFile(`music/${name}.wav`)} startFrom={startFrom} loop volume={(f) => interpolate(f, [0, fin, d - fout, d], [0, peak, peak, 0], clamp)} />
      </Sequence>
    );
  };
  const a2 = span('A2_child', 'A2_clay');
  const build = { from: beat('A3_forehand').from, to: beat('A4_gym').from + beat('A4_gym').dur };
  const warm = span('A5_redtie', 'A5_reflect');
  const a6 = { from: beat('A6_scroll').from, to: beat('A6_close').from + beat('A6_close').dur }; // → dropout #1 (A6_silence)
  const drop = { from: beat('A7_shatter').from, to: beat('A7_logo').from + beat('A7_logo').dur }; // → dropout #2 (END_drop)
  return (
    <>
      {cue('act2_piano', a2.from - 10, a2.to, 0.32, 40, 45)}
      {cue('build', build.from, build.to, 0.3, 4, 40)}
      {cue('act2_piano', warm.from, warm.to, 0.26, 30, 40, 30 * 9)}
      {cue('act6_drone', a6.from, a6.to, 0.3, 40, 2)}
      {cue('act7_drop', drop.from, drop.to, 0.42, 2, 3)}
    </>
  );
};

export const MainFilm: React.FC<FilmProps> = (p) => (
  <AbsoluteFill style={{ background: '#000' }}>
    {TIMELINE.beats.map((b) => (
      <Sequence key={b.id} from={b.from} durationInFrames={b.dur} name={b.id}>
        {scene(b, p)}
        {b.vo.map((v) => (
          <Sequence key={v.id} from={v.at} layout="none" name={`VO ${v.id}`}>
            <Audio src={staticFile(voFile(v.id))} volume={v.id === '06f' || v.id === '07a' ? 0.85 : 1} />
          </Sequence>
        ))}
      </Sequence>
    ))}
    <Music />
    {p.burnInTempVO && !allVoFinal && <TempVOBurnIn />}
  </AbsoluteFill>
);

export const FILM_FRAMES = TIMELINE.total;
