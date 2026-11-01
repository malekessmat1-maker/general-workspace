import './fonts';
import { Composition } from 'remotion';
import { Opening, OPENING_FRAMES } from './scenes/Opening';
import { RoomTest } from './scenes/RoomTest';
import { MainFilm, FILM_FRAMES } from './MainFilm';
import { BallTest } from './scenes/BallTest';
import { Teaser10, TEASER10_FRAMES, LogoReveal6, LOGO6_FRAMES, Teaser15, TEASER15_FRAMES } from './Teasers';
export const Root = () => (<>
  <Composition id="MainFilm" component={MainFilm} durationInFrames={FILM_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ showFounders: true, burnInTempVO: true }} />
  <Composition id="MainFilmAdSafe" component={MainFilm} durationInFrames={FILM_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ showFounders: false, burnInTempVO: true }} />
  <Composition id="Opening" component={Opening} durationInFrames={OPENING_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ showFounders: true }} />
  <Composition id="RoomTest" component={RoomTest} durationInFrames={40} fps={30} width={1920} height={1080} />
  <Composition id="BallTest" component={BallTest} durationInFrames={10} fps={30} width={1920} height={1080} />
  <Composition id="Teaser10" component={Teaser10} durationInFrames={TEASER10_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ showFounders: true }} />
  <Composition id="LogoReveal6" component={LogoReveal6} durationInFrames={LOGO6_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="Teaser15" component={Teaser15} durationInFrames={TEASER15_FRAMES} fps={30} width={1920} height={1080} />
</>);
