// Everything a composition can import from 'rushes'.
import { h, Fragment, AbsoluteFill, Sequence, Series, Loop, Freeze, useCurrentFrame, useVideoConfig, lint } from './jsx.js';
import { interpolate, interpolateColors, spring, measureSpring, Easing, random, clamp, lerp } from './anim.js';
import { measureText, fitText, splitText } from './text.js';
import { getPathLength, getPointAtLength } from './svgpath.js';
import * as motion from './motion.jsx';

const noState = (name) => () => {
  throw new Error(`${name} is not available. Every frame is drawn from scratch, so nothing can be remembered between frames: derive values from useCurrentFrame() instead.`);
};

const base = {
  // primitives
  View: 'View', Text: 'Text', Image: 'Image', Img: 'Image', Video: 'Video', Svg: 'Svg', Path: 'Path', Rect: 'Rect', Circle: 'Circle',
  Ellipse: 'Ellipse', Line: 'Line', Polyline: 'Polyline', Polygon: 'Polygon', G: 'G',
  // structure
  AbsoluteFill, Sequence, Series, Loop, Freeze, Fragment,
  // time
  useCurrentFrame, useVideoConfig,
  // animation
  interpolate, interpolateColors, spring, measureSpring, Easing, random, clamp, lerp,
  // text and paths
  measureText, fitText, splitText, getPathLength, getPointAtLength,
  // 4.2: the motion-design primitives the starter templates are built from (motion.jsx)
  ...Object.fromEntries(Object.entries(motion).filter(([k]) => k !== 'MOTION_DOCS')),
  // JSX plumbing and React habits that are harmless here
  createElement: h, h,
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (v) => ({ current: v }),
  useState: noState('useState'),
  useReducer: noState('useReducer'),
  useEffect: () => { lint('no-effects', 'useEffect does nothing here. Derive everything from useCurrentFrame().', 0); },
  useLayoutEffect: () => { lint('no-effects', 'useLayoutEffect does nothing here. Derive everything from useCurrentFrame().', 0); },
  memo: (c) => c,
  staticFile: (name) => name,
  asset: (name) => name,
};

const missing = new Map();
function stub(name) {
  let f = missing.get(name);
  if (!f) {
    f = function MissingExport() {
      lint('missing-export', `"${name}" is not part of 'rushes'. Available: View, Text, Image, Svg (Path, Rect, Circle, Line, Polyline, Polygon, G), AbsoluteFill, Sequence, Series, Loop.`, 0);
      return null;
    };
    missing.set(name, f);
  }
  return f;
}

/** The module object handed to `import ... from 'rushes'`. Unknown names resolve to a harmless stub that reports itself. */
export const api = new Proxy(base, {
  get(target, prop) {
    if (prop in target) return target[prop];
    if (typeof prop !== 'string' || prop === 'then' || prop === '__esModule' || prop === 'default') {
      return prop === 'default' ? api : undefined;
    }
    return stub(prop);
  },
});

const ALIASES = new Set(['rushes', 'react', 'remotion', 'react-native', 'react-native-svg', '@remotion/shapes', '@remotion/paths']);

export function requireModule(name) {
  if (ALIASES.has(name)) return api;
  throw new Error(`Cannot import "${name}". Only 'rushes' is available; everything a video needs is exported from it.`);
}
