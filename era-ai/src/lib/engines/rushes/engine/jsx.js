// A tiny JSX runtime. There is no reconciler and no state: the whole element tree
// is rebuilt from scratch for every frame, which is what keeps frames independent.

export const Fragment = Symbol.for('rushes.fragment');

const HOST = new Set(['View', 'Text', 'Image', 'Video', 'Svg', 'Path', 'Rect', 'Circle', 'Ellipse', 'Line', 'Polyline', 'Polygon', 'G']);
const SVG_SHAPES = new Set(['Path', 'Rect', 'Circle', 'Ellipse', 'Line', 'Polyline', 'Polygon', 'G']);

// HTML tag names still work (models slip into them), mapped to the native primitives.
const ALIAS = {
  div: 'View', section: 'View', main: 'View', header: 'View', footer: 'View', article: 'View', aside: 'View', nav: 'View',
  ul: 'View', ol: 'View', li: 'View',
  span: 'Text', p: 'Text', h1: 'Text', h2: 'Text', h3: 'Text', h4: 'Text', h5: 'Text', h6: 'Text', label: 'Text',
  strong: 'Text', b: 'Text', em: 'Text', i: 'Text', a: 'Text', small: 'Text', code: 'Text', mark: 'Text', u: 'Text',
  img: 'Image', video: 'Video', svg: 'Svg', path: 'Path', rect: 'Rect', circle: 'Circle', ellipse: 'Ellipse', line: 'Line',
  polyline: 'Polyline', polygon: 'Polygon', g: 'G',
};
const ALIAS_STYLE = { strong: { fontWeight: 700 }, b: { fontWeight: 700 }, em: { fontStyle: 'italic' }, i: { fontStyle: 'italic' }, u: { textDecorationLine: 'underline' },
  h1: { fontWeight: 700 }, h2: { fontWeight: 700 }, h3: { fontWeight: 700 }, h4: { fontWeight: 700 }, h5: { fontWeight: 700 }, h6: { fontWeight: 700 } };

// As on the web, text styles set on a container reach the text inside it. React Native does
// not do this, but models write web-style code often enough that it is worth honouring.
const INHERIT = ['color', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'fontWidth', 'lineHeight', 'letterSpacing',
  'textAlign', 'textTransform', 'textShadow', 'whiteSpace', 'direction', 'writingDirection'];
// Tags that flow inline with loose text around them.
const INLINE = new Set(['Text', 'span', 'strong', 'b', 'em', 'i', 'a', 'small', 'code', 'mark', 'u', 'br']);

const TEXT_PROPS = ['numberOfLines', 'adjustsFontSizeToFit', 'minimumFontScale', 'fit'];
const MAX_DEPTH = 400;
const MAX_NODES = 20000;

export function h(type, props, ...children) {
  let line = 0;
  let key = null;
  const p = {};
  if (props) {
    for (const k in props) {
      if (k === '__source') line = (props[k] && props[k].lineNumber) || 0;
      else if (k === '__self') continue;
      else if (k === 'key') key = props[k];
      else p[k] = props[k];
    }
  }
  if (children.length === 1) p.children = children[0];
  else if (children.length > 1) p.children = children;
  return { $$r: 1, type, props: p, line, key };
}

export function isElement(v) {
  return !!v && typeof v === 'object' && v.$$r === 1;
}

// ---- render context ---------------------------------------------------------

let cur = null; // { frame, config, abs }
let sink = null; // per-render collector
let curLine = 0; // source line of the component being rendered, for lints that have no line of their own

function needCtx(name) {
  if (!cur) throw new Error(`${name}() can only be called while a component is rendering`);
  return cur;
}

export function useCurrentFrame() {
  return needCtx('useCurrentFrame').frame;
}

export function useVideoConfig() {
  return needCtx('useVideoConfig').config;
}

export function lint(code, message, line) {
  if (sink) sink.lint(code, message, line || curLine || 0);
}

function flattenStyle(style, out) {
  if (!style) return out;
  if (Array.isArray(style)) {
    for (const s of style) flattenStyle(s, out);
    return out;
  }
  if (typeof style === 'object') {
    for (const k in style) {
      const v = style[k];
      if (v === undefined) continue;
      // '54px' means 54, and viewport units resolve against the frame: accept the CSS spellings.
      out[k] = typeof v === 'string' && v.length < 14 ? cssLength(v) : v;
    }
  }
  return out;
}
const UNIT = /^\s*(-?(?:\d+\.?\d*|\.\d+))(px|vw|vh|vmin|vmax|rem)\s*$/;
let frameW = 1080;
let frameH = 1920;
function cssLength(v) {
  const m = UNIT.exec(v);
  if (!m) return v;
  const n = parseFloat(m[1]);
  switch (m[2]) {
    case 'vw': return (n * frameW) / 100;
    case 'vh': return (n * frameH) / 100;
    case 'vmin': return (n * Math.min(frameW, frameH)) / 100;
    case 'vmax': return (n * Math.max(frameW, frameH)) / 100;
    case 'rem': return n * 16;
    default: return n;
  }
}

/** The context for an element's children: the text styles they inherit and the line to blame. */
function below(ctx, style, line) {
  let text = ctx.text;
  let copied = false;
  for (const k of INHERIT) {
    if (style[k] !== undefined) {
      if (!copied) { text = { ...(text || {}) }; copied = true; }
      text[k] = style[k];
    }
  }
  return copied || line !== ctx.line ? { ...ctx, text, line } : ctx;
}
function inherit(style, ctx) {
  const t = ctx.text;
  if (t) for (const k in t) if (style[k] === undefined) style[k] = t[k];
  return style;
}
const Rendered = Symbol.for('rushes.rendered'); // the output of a component that was already called
function callComponent(el, ctx) {
  const prev = cur;
  const prevLine = curLine;
  cur = ctx;
  curLine = el.line || curLine;
  try { return el.type(el.props); } catch (e) { annotate(e, el); throw e; } finally { cur = prev; curLine = prevLine; }
}
const isLoose = (c) => typeof c === 'string' || typeof c === 'number';
const isInline = (c) => isElement(c) && typeof c.type === 'string' && INLINE.has(c.type);

/** Loose text and the inline tags around it become one implied <Text>, as a browser would flow them. */
function impliedText(items, ctx, out, depth) {
  const node = { type: 'Text', props: {}, style: inherit({}, ctx), line: ctx.line || 0, children: [], runs: [], implied: true };
  collectRuns(items, ctx, node.runs, null, ctx.line || 0, depth + 1);
  if (node.runs.some((r) => r.text.trim())) out.push(node);
}

/** Children of a View. Groups loose text with its inline neighbours; everything else resolves one by one. */
function resolveChildren(children, ctx, out, depth) {
  if (children == null || children === false || children === true) return;
  if (isLoose(children)) return impliedText([children], ctx, out, depth);
  if (!Array.isArray(children) && !(isElement(children) && children.type === Fragment)) return resolveInto(children, ctx, out, depth);
  const flat = childList(children);
  if (!flat.some(isLoose)) {
    for (const c of flat) resolveInto(c, ctx, out, depth);
    return;
  }
  // Mixed content. A component that turns out to be text (an animated counter, say) joins the flow;
  // it is called once here and its result is carried along, so nothing renders twice.
  for (let k = 0; k < flat.length; k++) {
    const c = flat[k];
    if (!isElement(c) || typeof c.type !== 'function' || c.type.$$kind) continue;
    const res = callComponent(c, ctx);
    const parts = childList(res);
    if (parts.length && parts.every((x) => isLoose(x) || isInline(x))) { flat.splice(k, 1, ...parts); k += parts.length - 1; }
    else flat[k] = { $$r: 1, type: Rendered, props: { children: res }, line: c.line, key: null };
  }
  let i = 0;
  while (i < flat.length) {
    if (isLoose(flat[i]) || isInline(flat[i])) {
      let j = i;
      let loose = false;
      while (j < flat.length && (isLoose(flat[j]) || isInline(flat[j]))) { if (isLoose(flat[j])) loose = true; j++; }
      if (loose) impliedText(flat.slice(i, j), ctx, out, depth);
      else for (let k = i; k < j; k++) resolveInto(flat[k], ctx, out, depth);
      i = j;
    } else {
      resolveInto(flat[i], ctx, out, depth);
      i++;
    }
  }
}

const ABS_FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 };

function annotate(e, el) {
  if (e && typeof e === 'object') {
    if (!e.rushesLine && el.line) e.rushesLine = el.line;
    if (!e.rushesComponent && typeof el.type === 'function' && el.type.name) e.rushesComponent = el.type.name;
  }
}

function childList(children) {
  // Flatten arrays and fragments into a plain list of elements (used by Series).
  const out = [];
  const walk = (c) => {
    if (c == null || c === false || c === true) return;
    if (Array.isArray(c)) return c.forEach(walk);
    if (isElement(c) && c.type === Fragment) return walk(c.props.children);
    out.push(c);
  };
  walk(children);
  return out;
}

function sequenceInto(el, ctx, out, depth, from, duration) {
  const p = el.props;
  if (sink) sink.seq({ name: p.name || '', from: ctx.abs + from, duration, line: el.line, depth: ctx.seqDepth || 0 });
  if (ctx.frame < from || ctx.frame >= from + duration) return;
  const child = {
    frame: ctx.frame - from,
    abs: ctx.abs + from,
    seqDepth: (ctx.seqDepth || 0) + 1,
    config: isFinite(duration) ? { ...ctx.config, durationInFrames: duration } : ctx.config,
    text: ctx.text,
    line: ctx.line,
  };
  if (p.layout === 'none') {
    resolveChildren(p.children, child, out, depth + 1);
    return;
  }
  const node = { type: 'View', props: p, style: flattenStyle(p.style, { ...ABS_FILL }), line: el.line, children: [] };
  resolveChildren(p.children, below(child, node.style, el.line), node.children, depth + 1);
  out.push(node);
}

function collectRuns(children, ctx, runs, style, line, depth) {
  if (children == null || children === false || children === true) return;
  if (typeof children === 'string' || typeof children === 'number') {
    runs.push({ text: String(children), style, line });
    return;
  }
  if (Array.isArray(children)) {
    for (const c of children) collectRuns(c, ctx, runs, style, line, depth);
    return;
  }
  if (!isElement(children)) {
    lint('bad-child', 'Only text and <Text> can go inside <Text>.', line);
    return;
  }
  const el = children;
  if (depth > MAX_DEPTH) throw new Error('The component tree is too deep (a component may be rendering itself).');
  if (el.type === Fragment) return collectRuns(el.props.children, ctx, runs, style, line, depth + 1);
  if (typeof el.type === 'function') {
    const prev = cur;
    cur = ctx;
    let res;
    try { res = el.type(el.props); } catch (e) { annotate(e, el); throw e; } finally { cur = prev; }
    return collectRuns(res, ctx, runs, style, el.line || line, depth + 1);
  }
  if (el.type === 'br') {
    runs.push({ text: '\n', style, line });
    return;
  }
  const host = HOST.has(el.type) ? el.type : ALIAS[el.type];
  if (host === 'Text') {
    const merged = flattenStyle(el.props.style, { ...(style || {}), ...(ALIAS_STYLE[el.type] || {}) });
    return collectRuns(el.props.children, ctx, runs, merged, el.line || line, depth + 1);
  }
  lint('bad-child', `<${String(el.type)}> can't go inside <Text>. Put it next to the text in a <View style={{flexDirection: 'row'}}>.`, el.line || line);
}

function resolveInto(el, ctx, out, depth) {
  if (el == null || el === false || el === true) return;
  if (typeof el === 'string' || typeof el === 'number') {
    // Loose text that reached here on its own (a component returned a string): show it as text.
    if (String(el).trim()) out.push({ type: 'Text', props: {}, style: inherit({}, ctx), line: ctx.line || 0, children: [], runs: [{ text: String(el), style: null, line: ctx.line || 0 }], implied: true });
    return;
  }
  if (Array.isArray(el)) {
    for (const c of el) resolveInto(c, ctx, out, depth);
    return;
  }
  if (!isElement(el)) {
    lint('bad-child', 'A value that is not an element was returned from a component (objects are not valid children).', 0);
    return;
  }
  if (depth > MAX_DEPTH) throw new Error('The component tree is too deep (a component may be rendering itself).');
  if (sink && ++sink.count > MAX_NODES) throw new Error(`This frame has more than ${MAX_NODES} elements. Draw fewer, or draw many shapes inside one <Svg>.`);

  const { type, props } = el;
  if (type === Fragment || type === Rendered) return resolveInto(props.children, ctx, out, depth + 1);

  if (typeof type === 'function') {
    const kind = type.$$kind;
    if (kind === 'Sequence') {
      const from = Number(props.from) || 0;
      const d = props.durationInFrames;
      const duration = d === undefined || d === null ? Infinity : Number(d);
      if (!(duration > 0)) {
        lint('bad-sequence', `<Sequence> durationInFrames must be a positive number, got ${String(d)}.`, el.line);
        return;
      }
      return sequenceInto(el, ctx, out, depth, from, duration);
    }
    if (kind === 'Series') {
      let start = 0;
      for (const c of childList(props.children)) {
        if (!isElement(c) || !c.type || c.type.$$kind !== 'SeriesSequence') {
          lint('bad-series', '<Series> only accepts <Series.Sequence> children.', el.line);
          continue;
        }
        const dur = Number(c.props.durationInFrames);
        if (!(dur > 0)) {
          lint('bad-sequence', `<Series.Sequence> needs a positive durationInFrames, got ${String(c.props.durationInFrames)}.`, c.line);
          continue;
        }
        start += Number(c.props.offset) || 0;
        sequenceInto(c, ctx, out, depth, start, dur);
        start += dur;
      }
      return;
    }
    if (kind === 'SeriesSequence') {
      lint('bad-series', '<Series.Sequence> must be a direct child of <Series>.', el.line);
      return;
    }
    if (kind === 'Loop') {
      const d = Number(props.durationInFrames);
      if (!(d > 0)) return;
      const times = props.times === undefined ? Infinity : Number(props.times);
      if (ctx.frame < 0 || ctx.frame >= d * times) return;
      const child = { ...ctx, frame: ((ctx.frame % d) + d) % d, abs: ctx.abs + Math.floor(ctx.frame / d) * d, config: { ...ctx.config, durationInFrames: d } };
      return resolveInto(props.children, child, out, depth + 1);
    }
    if (kind === 'Freeze') {
      const child = { ...ctx, frame: Number(props.frame) || 0 };
      return resolveInto(props.children, child, out, depth + 1);
    }
    const prev = cur;
    const prevLine = curLine;
    cur = ctx;
    curLine = el.line || curLine;
    let res;
    try { res = type(props); } catch (e) { annotate(e, el); throw e; } finally { cur = prev; curLine = prevLine; }
    try {
      // 4.2: what a component from 'rushes' draws has no line of its own: it takes the line of the element in the
      // composition that used it, so a finding names that line and its nodes keep their own numbering.
      return resolveInto(res, el.line && el.line !== ctx.line ? { ...ctx, line: el.line } : ctx, out, depth + 1);
    } catch (e) { annotate(e, el); throw e; }
  }

  if (typeof type !== 'string') {
    lint('bad-type', 'An element has an invalid type (is a component undefined? check the import).', el.line);
    return;
  }
  if (type === 'br') return; // a line break only means something inside text
  const host = HOST.has(type) ? type : ALIAS[type];
  if (!host) {
    lint('unknown-tag', `<${type}> is not supported. Use View, Text, Image or Svg.`, el.line);
    return resolveInto(props.children, ctx, out, depth + 1);
  }
  const style = flattenStyle(props.style, {});
  if (host !== type) {
    // Web habits: a <div> with display:flex lays out as a row unless told otherwise.
    if (host === 'View' && style.display === 'flex' && style.flexDirection === undefined) style.flexDirection = 'row';
    if (ALIAS_STYLE[type]) Object.assign(style, { ...ALIAS_STYLE[type], ...style });
    lint('html-tag', `<${type}> works, but prefer <${host}>.`, el.line);
  }
  const node = { type: host, props, style, line: el.line || ctx.line || 0, children: [] };
  if (host === 'Text') {
    // React Native passes these as props; accept them there as well as in style.
    for (const k of TEXT_PROPS) if (props[k] !== undefined && style[k] === undefined) style[k] = props[k];
    inherit(style, ctx);
    node.runs = [];
    collectRuns(props.children, ctx, node.runs, null, el.line, depth + 1);
  } else if (host === 'Svg' || host === 'G') {
    resolveShapes(props.children, ctx, node.children, depth + 1);
  } else if (SVG_SHAPES.has(host)) {
    // A bare shape outside <Svg>: nothing to draw into.
    lint('shape-outside-svg', `<${host}> must be inside an <Svg>.`, el.line);
    return;
  } else if (host === 'View') {
    resolveChildren(props.children, below(ctx, style, node.line), node.children, depth + 1);
  }
  out.push(node);
}

function resolveShapes(children, ctx, out, depth) {
  if (children == null || children === false || children === true) return;
  if (Array.isArray(children)) {
    for (const c of children) resolveShapes(c, ctx, out, depth);
    return;
  }
  if (!isElement(children)) return;
  const el = children;
  if (depth > MAX_DEPTH) throw new Error('The component tree is too deep (a component may be rendering itself).');
  if (sink && ++sink.count > MAX_NODES) throw new Error(`This frame has more than ${MAX_NODES} elements.`);
  if (el.type === Fragment) return resolveShapes(el.props.children, ctx, out, depth + 1);
  if (typeof el.type === 'function') {
    const kind = el.type.$$kind;
    if (kind === 'Sequence') {
      const from = Number(el.props.from) || 0;
      const d = el.props.durationInFrames;
      const duration = d === undefined || d === null ? Infinity : Number(d);
      if (ctx.frame < from || ctx.frame >= from + duration) return;
      return resolveShapes(el.props.children, { ...ctx, frame: ctx.frame - from, abs: ctx.abs + from }, out, depth + 1);
    }
    const prev = cur;
    cur = ctx;
    let res;
    try { res = el.type(el.props); } catch (e) { annotate(e, el); throw e; } finally { cur = prev; }
    return resolveShapes(res, ctx, out, depth + 1);
  }
  const host = HOST.has(el.type) ? el.type : ALIAS[el.type];
  if (!host || !SVG_SHAPES.has(host)) {
    lint('bad-child', `<${String(el.type)}> can't go inside <Svg>. Only Path, Rect, Circle, Ellipse, Line, Polyline, Polygon and G can.`, el.line);
    return;
  }
  const node = { type: host, props: el.props, line: el.line, children: [] };
  if (host === 'G') resolveShapes(el.props.children, ctx, node.children, depth + 1);
  out.push(node);
}

/**
 * Turn the root element into a plain tree of nodes for one frame.
 * Returns { root, lints, seqs }.
 */
export function resolveTree(rootElement, frame, config) {
  const lints = new Map();
  const seqs = [];
  const mySink = {
    count: 0,
    lint(code, message, line) {
      const key = code + '|' + line + '|' + message;
      if (!lints.has(key)) lints.set(key, { code, message, line });
    },
    seq(s) { seqs.push(s); },
  };
  const prevSink = sink;
  const prevCur = cur;
  sink = mySink;
  cur = null;
  frameW = config.width;
  frameH = config.height;
  const root = { type: 'View', props: {}, style: { width: config.width, height: config.height, overflow: 'hidden' }, line: 0, children: [], isRoot: true };
  try {
    resolveInto(rootElement, { frame, config, abs: 0, seqDepth: 0, text: null, line: 0 }, root.children, 0);
    assignIds(root);
  } catch (e) {
    sink = prevSink;
    throw e;
  } finally {
    cur = prevCur;
  }
  // The sink stays in place so layout and paint can report lints; the caller ends the frame.
  return { root, lints, seqs, end() { sink = prevSink; } };
}

function assignIds(root) {
  const seen = new Map();
  const walk = (n) => {
    const line = n.line || 0;
    const k = seen.get(line) || 0;
    seen.set(line, k + 1);
    n.id = line + ':' + k;
    if (n.type !== 'Svg') for (const c of n.children) walk(c);
  };
  walk(root);
}

// ---- built-in structural components ----------------------------------------

export function AbsoluteFill(props) {
  const { style, children, ...rest } = props || {};
  return h('View', { ...rest, style: [ABS_FILL, style] }, children);
}

export function Sequence() { return null; }
Sequence.$$kind = 'Sequence';

export function Series() { return null; }
Series.$$kind = 'Series';
function SeriesSequence() { return null; }
SeriesSequence.$$kind = 'SeriesSequence';
Series.Sequence = SeriesSequence;

export function Loop() { return null; }
Loop.$$kind = 'Loop';

export function Freeze() { return null; }
Freeze.$$kind = 'Freeze';
