// The motion primitives of 'rushes' (src/engine/motion.jsx), one line each: what an AI is told when the code it
// edits uses them. No imports, so the app can read it without the engine.
export const MOTION_DOCS = {
  useStage: 'useStage() -> { f, fps, N, W, H, u, portrait, wide, square, seed, safe {t,r,b,l}, box {x,y,w,h}, vary(key, list) }',
  Content: '<Content justify align gap>children</Content>: the safe box as a flex column',
  vary: 'vary(seed, key, list): one of list by the take\'s seed (the first with no seed)',
  pop: 'pop(frame, at, feel): spring 0..1; feel snappy|bouncy|heavy|soft|elastic|stiff|lazy|punch',
  ease: 'ease(frame, a, b, kind, from, to): kind out|in|inOut|expo|back|sine|bounce|linear',
  shake: 'shake(frame, at, dur, amp, key) -> { x, y, r }', drift: 'drift(frame, speed, amount, phase)',
  fitSize: 'fitSize(text, width, max, lines, { font, weight, spacing, upper }) -> font size that fits',
  Words: '<Words text size font weight color accent mark="color|bg|underline|box" fx="rise|drop|slam|pop|fade|blur|slide|stretch|flip|wave|type" start stagger align upper /> (*word* is marked, \\n breaks a line)',
  Letters: '<Letters text size font fx="rise|pop|wave|scramble|flap|slot" start stagger settle cell accent />',
  Typed: '<Typed text start cps caret style />', Count: '<Count value from start dur decimals prefix suffix roll style />',
  Ring: '<Ring size thick progress color track segments={[{v,color}]} />', Spark: '<Spark values w h color progress area dots />',
  Icon: '<Icon name size color progress />', Scribble: '<Scribble kind="circle|underline|strike|cross|check|arrow|box|zigzag|bracket" w h color progress salt />',
  Grain: '<Grain amount count color />', Scanlines: '<Scanlines gap opacity roll />', Halftone: '<Halftone w h gap color grow from />',
  Grid: '<Grid gap color opacity kind="lines|dots" shift major />', Paper: '<Paper w h color edges="tb" salt>children</Paper>', Tape: '<Tape w h color rotate />',
  Rays: '<Rays size count color opacity spin />', Speed: '<Speed count color opacity />', Confetti: '<Confetti start dur count colors x y />',
  Burst: '<Burst size points color rotate>children</Burst>', Phone: '<Phone w color screen>children</Phone>', Window: '<Window w h title titleSize color bar ink>children</Window>',
  Cursor: '<Cursor x y size press ring />', Bubble: '<Bubble side text color ink size maxWidth />', Dots: '<Dots size color />', Stars: '<Stars count value size color start />',
  Avatar: '<Avatar name size color ink />', Marquee: '<Marquee items speed gap style width />', Reel: '<Reel items index spin cell w style />',
  Aurora: '<Aurora colors base speed />', Shutter: '<Shutter progress bands colors dir />', Extrude: '<Extrude text style depth shade angle />',
  helpers: 'markedWords(text), tint(colour, alpha), shade(colour, -1..1), nums(v), items(v), formatNum(v, decimals), countAt(frame, value, opts), typedAt(frame, text, start, cps, fps), plain(text), arc(cx, cy, r, a0, a1), tornPath(w, h, edges, key), stepped(frame, every), chance(seed, key)',
};
