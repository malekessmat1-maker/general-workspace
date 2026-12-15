// The motion styles: nine ways a video's graphics can move and be drawn, each with its own entrances, its own
// cards, its own type and its own transitions, so two videos need not look like each other. The take's seed
// picks one unless the person does (src/edit/seed.js). This file is the list and what each is called; how each
// behaves is in kit-base.js (entrances, springs, cards, type) and the pass (transitions, pages).
// "classic" is how every graphic looked up to 3.2: takes made before 4.0 keep it.

import { MOTION_FOR_44 } from '../edit/styles44.js';

export const MOTION_STYLES = {
  classic: { name: 'Classic', blurb: 'The look of 3.2: springs and soft cards.', heading: '', body: '', trans: ['whip-left', 'whip-right', 'slide-left', 'zoom'], page: 'glow' },
  electric: { name: 'Electric Impact', blurb: 'Huge slanted type that slams in and shakes; hard shadows, flashes.', heading: 'Anton', body: 'Inter', upper: true, trans: ['flash', 'glitch', 'zoom', 'whip-left'], page: 'rays' },
  editorial: { name: 'Editorial Explainer', blurb: 'Serif headlines, thin rules, calm reveals: a magazine that moves.', heading: 'Playfair Display', body: 'DM Sans', upper: false, trans: ['fade', 'wipe-left', 'slide-up', 'blur'], page: 'paper' },
  isometric: { name: 'Isometric Card Flight', blurb: 'Cards fly in on the diagonal and stack, drawn at an angle.', heading: 'Space Grotesk', body: 'Space Grotesk', upper: false, trans: ['slide-left', 'slide-up', 'slide-right', 'zoom'], page: 'grid' },
  collage: { name: 'Paper Collage', blurb: 'Cut-outs with white edges, a little crooked, moving on twos like stop motion.', heading: 'Permanent Marker', body: 'DM Sans', upper: false, trans: ['slide-down', 'wipe-right', 'flash', 'slide-up'], page: 'paper' },
  flipboard: { name: 'Flip Board', blurb: 'Tiles that flip over to show the next thing, like a departures board.', heading: 'JetBrains Mono', body: 'DM Mono', upper: true, trans: ['slide-up', 'slide-down', 'wipe-left', 'iris'], page: 'dots' },
  velocity: { name: 'Velocity', blurb: 'Everything arrives at speed: slanted, stretched, with lines of motion behind.', heading: 'Archivo', body: 'Inter', upper: true, trans: ['whip-left', 'whip-right', 'slide-left', 'zoom'], page: 'lines' },
  launch: { name: 'Kinetic Type Launch', blurb: 'Words launch up from the bottom, big, one after another.', heading: 'Outfit', body: 'Outfit', upper: false, trans: ['slide-up', 'zoom', 'whip-left', 'flash'], page: 'glow' },
  tilt: { name: '3D Tilt Cards', blurb: 'Glass cards that swing round in depth and keep a slow sway.', heading: 'Outfit', body: 'Inter', upper: false, trans: ['blur', 'zoom', 'slide-left', 'iris'], page: 'mesh' },
  mockup: { name: 'Floating UI', blurb: 'Windows from an app, tilted and floating, with the content inside.', heading: 'Inter', body: 'Inter', upper: false, trans: ['blur', 'fade', 'slide-up', 'zoom'], page: 'mesh' },
};

/** The styles a seed may pick: every one but the old look. */
export const MOTION_IDS = Object.keys(MOTION_STYLES).filter((id) => id !== 'classic');
export const motionStyle = (id) => MOTION_STYLES[id] || MOTION_STYLES.classic;
export const isMotionStyle = (id) => typeof id === 'string' && !!MOTION_STYLES[id];

/** Which motion styles suit each editing style best, in no order: a formal video is not given flashes and slams. */
export const MOTION_FOR = {
  formal: ['editorial', 'tilt', 'mockup', 'isometric'],
  cinematic: ['editorial', 'tilt', 'velocity', 'launch'],
  funny: ['collage', 'electric', 'launch', 'flipboard', 'velocity'],
  energy: ['electric', 'velocity', 'launch', 'tilt', 'flipboard', 'isometric'],
  documentary: ['editorial', 'collage', 'tilt', 'mockup'],
  // 4.3: the editing themes. Their own fonts stay; the motion style decides how things arrive and what a card is.
  essay: ['editorial', 'collage'],
  creator: ['launch', 'velocity', 'electric', 'tilt'],
  ugc: ['mockup', 'launch'],
  luxury: ['editorial', 'tilt'],
  keynote: ['mockup', 'isometric', 'tilt', 'launch'],
  podcast: ['launch', 'tilt', 'editorial'],
  pov: ['editorial', 'tilt'],
  newsroom: ['flipboard', 'velocity', 'editorial'],
  retro: ['collage', 'flipboard'],
  explainer: ['isometric', 'mockup', 'velocity', 'launch'],
  acid: ['electric', 'velocity', 'flipboard'],
  calm: ['editorial', 'tilt'],
  // 4.4: the thirty-six styles of edit/styles44.js
  ...MOTION_FOR_44,
};
