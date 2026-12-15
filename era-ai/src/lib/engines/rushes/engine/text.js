// Text measuring, line breaking and drawing on a 2D canvas.
// Shaping (ligatures, Arabic joining, bidi inside a line) is done by the browser's
// text stack; this module decides where lines break and where each piece goes.
import { lint } from './jsx.js';
import { parseColor, rgbaString } from './color.js';

// Bundled faces come first so text looks the same on every machine; system fonts cover the rest.
const FALLBACK = "'Inter', 'Noto Sans Arabic', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif";
const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded']);
const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LTR_RE = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ぀-ヿ一-鿿]/;
const NO_SPACE_SCRIPT = /[฀-๿぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/;
const JOINED_SCRIPT = /[؀-ۿݐ-ݿࢠ-ࣿऀ-෿]/;
const EPS = 0.05;

let mctx = null;
const widthCache = new Map();
const metricCache = new Map();
let knownFamilies = null; // Set of lower-cased bundled family names, for the missing-font lint

export function setMeasureContext(ctx) { mctx = ctx; }
export function setKnownFamilies(set) { knownFamilies = set; }
export function clearTextCaches() { widthCache.clear(); metricCache.clear(); }

function weightOf(w) {
  if (w === undefined || w === null || w === 'normal') return 400;
  if (w === 'bold') return 700;
  const n = Number(w);
  return isFinite(n) && n > 0 ? Math.round(n) : 400;
}

function familyList(family) {
  if (!family) return FALLBACK;
  const parts = String(family).split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const quoted = parts.map((p) => (GENERIC.has(p.toLowerCase()) ? p : `'${p.replace(/'/g, '')}'`));
  return quoted.join(', ') + ', ' + FALLBACK;
}

const STRETCH = [[50, 'ultra-condensed'], [62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded'], [150, 'extra-expanded'], [200, 'ultra-expanded']];
function stretchOf(v) {
  if (v === undefined || v === null) return 'normal';
  if (typeof v === 'string' && isNaN(parseFloat(v))) return v;
  const n = parseFloat(v);
  let best = STRETCH[4];
  for (const s of STRETCH) if (Math.abs(s[0] - n) < Math.abs(best[0] - n)) best = s;
  return best[1];
}

function letterSpacingOf(v, size) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = parseFloat(v);
    if (!isFinite(n)) return 0;
    return v.trim().endsWith('em') ? n * size : n;
  }
  return 0;
}

/** Resolve the style of one run into concrete font settings. */
function runFont(base, over, scale) {
  const s = over ? { ...base, ...over } : base;
  const size = Math.max(1, (Number(s.fontSize) || 16) * scale);
  const weight = weightOf(s.fontWeight);
  const italic = s.fontStyle === 'italic' || s.fontStyle === 'oblique';
  const stretch = stretchOf(s.fontStretch ?? s.fontWidth);
  const ls = letterSpacingOf(s.letterSpacing, size) * (typeof s.letterSpacing === 'number' ? scale : 1);
  const font = `${italic ? 'italic ' : ''}${weight} ${size}px ${familyList(s.fontFamily)}`;
  return { s, size, font, stretch, ls, key: font + '|' + stretch + '|' + ls };
}

function applyFont(ctx, f) {
  ctx.font = f.font;
  if ('fontStretch' in ctx) ctx.fontStretch = f.stretch;
  if ('letterSpacing' in ctx) ctx.letterSpacing = f.ls + 'px';
  if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
}

function widthOf(f, text) {
  const key = f.key + '|' + text;
  let w = widthCache.get(key);
  if (w === undefined) {
    applyFont(mctx, f);
    w = mctx.measureText(text).width;
    if (widthCache.size > 30000) widthCache.clear();
    widthCache.set(key, w);
  }
  return w;
}

function metricsOf(f) {
  let m = metricCache.get(f.key);
  if (!m) {
    applyFont(mctx, f);
    const t = mctx.measureText('Hxgp');
    let asc = t.fontBoundingBoxAscent, desc = t.fontBoundingBoxDescent;
    if (!(asc > 0)) { asc = f.size * 0.8; desc = f.size * 0.2; }
    m = { asc, desc };
    if (metricCache.size > 2000) metricCache.clear();
    metricCache.set(f.key, m);
  }
  return m;
}

function transformText(text, mode) {
  if (mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lowercase') return text.toLowerCase();
  if (mode === 'capitalize') return text.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
  return text;
}

let graphemes = null;
function splitGraphemes(str) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    graphemes = graphemes || new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(graphemes.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

/** Base direction of a string: 'rtl' when its first strong character is right-to-left. */
export function directionOf(text) {
  for (const ch of text) {
    if (RTL_RE.test(ch)) return 'rtl';
    if (LTR_RE.test(ch)) return 'ltr';
  }
  return 'ltr';
}

function tokenize(node, baseStyle, scale) {
  const tokens = [];
  const fonts = [];
  node.runs.forEach((run, ri) => {
    const f = runFont(baseStyle, run.style, scale);
    fonts.push(f);
    const text = transformText(run.text, f.s.textTransform);
    const re = /(\n)|([ \t]+)|([^ \t\n]+)/g;
    let m;
    while ((m = re.exec(text))) {
      if (m[1]) tokens.push({ nl: true, run: ri });
      else if (m[2]) tokens.push({ space: true, text: m[2], run: ri, w: widthOf(f, m[2]) });
      else if (NO_SPACE_SCRIPT.test(m[3])) {
        for (const g of splitGraphemes(m[3])) tokens.push({ text: g, run: ri, w: widthOf(f, g), glue: true });
      } else tokens.push({ text: m[3], run: ri, w: widthOf(f, m[3]) });
    }
  });
  return { tokens, fonts };
}

function breakLines(tokens, maxW) {
  const lines = [];
  let cur = { toks: [], width: 0 };
  let pending = []; // spaces waiting to see if a word follows on the same line
  let pendingW = 0;
  let widest = 0;
  const push = (hard) => {
    lines.push({ toks: cur.toks, width: cur.width, hard });
    cur = { toks: [], width: 0 };
    pending = [];
    pendingW = 0;
  };
  for (const t of tokens) {
    if (t.nl) { push(true); continue; }
    if (t.space) {
      if (cur.toks.length) { pending.push(t); pendingW += t.w; }
      continue;
    }
    if (t.w > widest) widest = t.w;
    if (cur.toks.length && cur.width + pendingW + t.w > maxW + EPS) push(false);
    if (pending.length) { cur.toks.push(...pending); cur.width += pendingW; pending = []; pendingW = 0; }
    cur.toks.push(t);
    cur.width += t.w;
  }
  lines.push({ toks: cur.toks, width: cur.width, hard: true });
  return { lines, widest };
}

function buildSegments(line) {
  // Merge neighbouring tokens of the same run into one drawable segment.
  const segs = [];
  for (const t of line.toks) {
    const last = segs[segs.length - 1];
    if (last && last.run === t.run) { last.text += t.text; last.w += t.w; }
    else segs.push({ run: t.run, text: t.text, w: t.w });
  }
  return segs;
}

function lineHeightOf(s, size) {
  const lh = s.lineHeight;
  if (typeof lh === 'number' && isFinite(lh) && lh > 0) return lh <= 4 ? lh * size : lh * (size / (Number(s.fontSize) || size));
  if (typeof lh === 'string') {
    const n = parseFloat(lh);
    if (isFinite(n) && n > 0) return lh.trim().endsWith('px') ? n * (size / (Number(s.fontSize) || size)) : n * size;
  }
  return size * 1.2;
}

function layoutAt(node, maxW, scale) {
  const base = node.style;
  if (base.whiteSpace === 'nowrap') maxW = Infinity;
  const { tokens, fonts } = tokenize(node, base, scale);
  const baseFont = runFont(base, null, scale);
  const lh = lineHeightOf(base, baseFont.size);
  let { lines, widest } = breakLines(tokens, maxW);
  const limit = Number(base.numberOfLines) > 0 ? Math.floor(Number(base.numberOfLines)) : 0;
  let truncated = false;
  const totalLines = lines.length;
  if (limit && lines.length > limit) {
    truncated = true;
    lines = lines.slice(0, limit);
    const last = lines[limit - 1];
    const f = fonts[last.toks.length ? last.toks[last.toks.length - 1].run : 0] || baseFont;
    const ell = widthOf(f, '…');
    while (last.toks.length && last.width + ell > maxW + EPS) {
      const t = last.toks.pop();
      last.width -= t.w;
    }
    while (last.toks.length && last.toks[last.toks.length - 1].space) {
      const t = last.toks.pop();
      last.width -= t.w;
    }
    last.toks.push({ text: '…', run: last.toks.length ? last.toks[last.toks.length - 1].run : 0, w: ell });
    last.width += ell;
  }
  let width = 0;
  for (const l of lines) {
    l.segs = buildSegments(l);
    if (l.width > width) width = l.width;
  }
  const m = metricsOf(baseFont);
  return { lines, fonts, baseFont, width, widest, height: lines.length * lh, lh, asc: m.asc, desc: m.desc, scale, truncated, totalLines };
}

function fitScale(node, maxW, maxH) {
  // Largest font scale (<= 1) at which the text fits the box.
  // `fit` means "shrink until it fits on numberOfLines lines" (one line unless told otherwise).
  const base = node.style;
  const limit = Number(base.numberOfLines) > 0 ? Math.floor(Number(base.numberOfLines)) : 1;
  const free = { ...node, style: { ...base, numberOfLines: 0 } };
  const fits = (sc) => {
    const L = layoutAt(free, maxW, sc);
    if (L.widest > maxW + EPS) return false;
    if (L.lines.length > limit) return false;
    if (isFinite(maxH) && L.height > maxH + EPS) return false;
    return true;
  };
  if (fits(1)) return 1;
  let lo = Math.min(1, Math.max(0.05, Number(base.minimumFontScale) || 0.2));
  let hi = 1;
  if (!fits(lo)) return lo;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid; else hi = mid;
  }
  return lo;
}

function wantsFit(style) {
  return style.fit === true || style.fit === 'width' || style.fit === 'box' || style.adjustsFontSizeToFit === true;
}

/**
 * Measure function used by the layout engine.
 * Modes: 0 = no limit, 1 = exactly this size, 2 = at most this size.
 */
export function measureTextNode(node, availW, wMode, availH, hMode) {
  const maxW = wMode === 0 || availW === undefined ? Infinity : Math.max(0, availW);
  const maxH = node.style.fit === 'box' && hMode === 1 && availH !== undefined ? availH : Infinity;
  let scale = 1;
  if (wantsFit(node.style) && isFinite(maxW)) scale = fitScale(node, maxW, maxH);
  const L = layoutAt(node, maxW, scale);
  node._text = L;
  node._textMaxW = maxW;
  const first = L.lh > 0 ? (L.lh - (L.asc + L.desc)) / 2 + L.asc : L.asc;
  node._baseline = first;
  return { w: wMode === 1 ? availW : Math.min(L.width, maxW), h: L.height };
}

/** Called once the box size is final, so lines are broken for the real width. */
export function finalizeTextNode(node, innerW, innerH) {
  let scale = 1;
  if (wantsFit(node.style)) scale = fitScale(node, innerW, node.style.fit === 'box' ? innerH : Infinity);
  const prev = node._text;
  if (!prev || Math.abs(node._textMaxW - innerW) > 0.01 || prev.scale !== scale) {
    node._text = layoutAt(node, innerW + EPS, scale);
  }
  const L = node._text;
  L.boxW = innerW;
  L.boxH = innerH;
  L.overflowX = Math.max(0, L.widest - innerW, L.width - innerW);
  L.overflowY = Math.max(0, L.height - innerH);
  L.dir = node.style.direction === 'rtl' || node.style.direction === 'ltr' ? node.style.direction : directionOf(node.runs.map((r) => r.text).join(''));
  const fam = String((node.style.fontFamily || 'Inter')).split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();
  if (knownFamilies && fam && !GENERIC.has(fam) && !knownFamilies.has(fam)) {
    lint('missing-font', `The font "${fam}" is not bundled, so a system font is used instead. Pick one from the font list.`, node.line);
  }
}

function alignOf(style, dir) {
  const a = style.textAlign;
  if (a === 'center' || a === 'left' || a === 'right') return a;
  if (a === 'end') return dir === 'rtl' ? 'left' : 'right';
  return dir === 'rtl' ? 'right' : 'left';
}

const SHADOW_FAR = 20000; // device pixels: where a shadow's caster is drawn

/** One text shadow written as CSS ("2px 4px 6px #000"). */
function oneShadow(str) {
  const colorM = /(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-fA-F]{3,8})/.exec(str);
  const rest = colorM ? str.replace(colorM[0], ' ') : str;
  const nums = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
  let color = colorM ? colorM[0] : null;
  if (!color) {
    const word = rest.replace(/-?\d*\.?\d+(px)?/g, ' ').trim().split(/\s+/)[0];
    color = word || 'rgba(0,0,0,0.5)';
  }
  return { x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, color };
}

/**
 * The text's shadows, first (topmost) first: every entry of a CSS list ("1px 1px 0 #000, 2px 2px 0 #000" is how
 * a block of type gets its depth), or the one of textShadowColor / textShadowOffset / textShadowRadius.
 */
function parseTextShadows(s) {
  if (typeof s.textShadow === 'string' && s.textShadow !== 'none') return s.textShadow.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean).slice(0, 64).map(oneShadow);
  if (s.textShadowColor) {
    const off = s.textShadowOffset || {};
    return [{ x: off.width || 0, y: off.height || 0, blur: s.textShadowRadius || 0, color: s.textShadowColor }];
  }
  return [];
}

/**
 * Draw a laid-out text node. The context origin is the top-left of the node's
 * content box. `env.deviceScale` converts shadow lengths, which ignore transforms.
 */
export function drawTextNode(ctx, node, env) {
  const L = node._text;
  if (!L) return;
  const base = node.style;
  const dir = L.dir || 'ltr';
  const align = alignOf(base, dir);
  const shadows = parseTextShadows(base);
  const boxW = L.boxW;
  const vAlign = base.textAlignVertical || base.verticalAlign;
  let y0 = 0;
  if (vAlign === 'center' || vAlign === 'middle') y0 = (L.boxH - L.height) / 2;
  else if (vAlign === 'bottom') y0 = L.boxH - L.height;

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  for (let i = 0; i < L.lines.length; i++) {
    const line = L.lines[i];
    if (!line.segs.length) continue;
    let width = line.width;
    // Trailing spaces don't count towards alignment.
    const lastTok = line.toks[line.toks.length - 1];
    if (lastTok && lastTok.space) width -= lastTok.w;
    const x0 = align === 'center' ? (boxW - width) / 2 : align === 'right' ? boxW - width : 0;
    const top = y0 + i * L.lh;
    const baseline = top + (L.lh - (L.asc + L.desc)) / 2 + L.asc;
    let x = dir === 'rtl' ? x0 + width : x0;
    for (const seg of line.segs) {
      const f = L.fonts[seg.run] || L.baseFont;
      const s = f.s;
      const sx = dir === 'rtl' ? x - seg.w : x;
      applyFont(ctx, f);
      ctx.direction = dir;
      const fill = parseColor(s.color ?? '#000000') || [0, 0, 0, 1];
      if (s.backgroundColor && node.runs[seg.run] && node.runs[seg.run].style) {
        // Inline highlight behind a nested <Text>.
        const bg = parseColor(s.backgroundColor);
        if (bg) {
          const padX = Number(s.paddingHorizontal ?? s.padding ?? 0) * L.scale;
          const padY = Number(s.paddingVertical ?? s.padding ?? 0) * L.scale;
          const m = metricsOf(f);
          const r = Number(s.borderRadius || 0) * L.scale;
          const trimmed = seg.text.replace(/\s+$/, '');
          const tw = trimmed === seg.text ? seg.w : widthOf(f, trimmed);
          ctx.fillStyle = rgbaString(bg);
          ctx.beginPath();
          const bx = dir === 'rtl' ? sx + (seg.w - tw) - padX : sx - padX;
          if (ctx.roundRect) ctx.roundRect(bx, baseline - m.asc - padY, tw + padX * 2, m.asc + m.desc + padY * 2, r);
          else ctx.rect(bx, baseline - m.asc - padY, tw + padX * 2, m.asc + m.desc + padY * 2);
          ctx.fill();
        }
      }
      if (!env.hideText) {
        const strokeW = Number(s.strokeWidth ?? s.textStrokeWidth ?? 0) * L.scale;
        const strokeC = s.strokeColor ?? s.textStrokeColor;
        if (strokeW > 0 && strokeC) {
          ctx.lineJoin = 'round';
          ctx.lineWidth = strokeW * 2;
          ctx.strokeStyle = rgbaString(parseColor(strokeC) || [0, 0, 0, 1]);
          ctx.strokeText(seg.text, sx, baseline);
        }
        // Each shadow is cast by a copy of the text drawn far off the canvas, so only the shadow lands, in list
        // order with the first on top; then the text itself is drawn over them.
        for (let k = shadows.length - 1; k >= 0; k--) {
          const sh = shadows[k];
          const sc = parseColor(sh.color) || [0, 0, 0, 0.5];
          if (!(sc[3] > 0)) continue;
          const d = env.deviceVector(ctx, sh.x, sh.y);
          ctx.save();
          const m = ctx.getTransform();
          ctx.setTransform(m.a, m.b, m.c, m.d, m.e - SHADOW_FAR, m.f);
          ctx.shadowColor = rgbaString(sc);
          ctx.shadowOffsetX = d.x + SHADOW_FAR;
          ctx.shadowOffsetY = d.y;
          ctx.shadowBlur = sh.blur * d.scale;
          ctx.fillStyle = '#000';
          ctx.fillText(seg.text, sx, baseline);
          ctx.restore();
        }
        ctx.fillStyle = rgbaString(fill);
        ctx.fillText(seg.text, sx, baseline);
        const deco = s.textDecorationLine || s.textDecoration;
        if (deco && deco !== 'none') {
          const th = Math.max(1, f.size / 14);
          ctx.fillStyle = rgbaString(parseColor(s.textDecorationColor ?? s.color ?? '#000') || fill);
          if (String(deco).includes('underline')) ctx.fillRect(sx, baseline + f.size * 0.1, seg.w, th);
          if (String(deco).includes('line-through')) ctx.fillRect(sx, baseline - f.size * 0.3, seg.w, th);
        }
      }
      x = dir === 'rtl' ? x - seg.w : x + seg.w;
    }
  }
}

/** Plain string content of a text node (for checks, selection and matching edits). */
export function textContent(node) {
  return node.runs.map((r) => r.text).join('');
}

// ---- helpers exposed to compositions ---------------------------------------

export function measureText(text, style) {
  if (!mctx) return { width: 0, height: 0 };
  const s = style || {};
  const node = { style: s, runs: [{ text: String(text), style: null }], line: 0 };
  const L = layoutAt(node, s.maxWidth !== undefined ? Number(s.maxWidth) : Infinity, 1);
  return { width: L.width, height: L.height, lines: L.lines.length };
}

/** Font size at which `text` fits `width` (and `maxLines`, default 1). */
export function fitText({ text, width, style, maxLines = 1, max = 400, min = 8 } = {}) {
  if (!mctx || !(width > 0)) return { fontSize: (style && style.fontSize) || 16 };
  const s = { ...(style || {}) };
  const fits = (size) => {
    const node = { style: { ...s, fontSize: size }, runs: [{ text: String(text), style: null }], line: 0 };
    const L = layoutAt(node, width, 1);
    return L.widest <= width + EPS && L.lines.length <= maxLines;
  };
  let lo = min, hi = max;
  if (!fits(lo)) return { fontSize: lo };
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid; else hi = mid;
  }
  return { fontSize: Math.floor(lo * 10) / 10 };
}

/** Split text for per-word or per-character animation without breaking joined scripts. */
export function splitText(text, by = 'word') {
  const str = String(text);
  if (by === 'line') return str.split('\n');
  if (by === 'word') return str.split(/\s+/).filter(Boolean);
  if (JOINED_SCRIPT.test(str)) return str.split(/\s+/).filter(Boolean); // letters of joined scripts must stay together
  return splitGraphemes(str);
}
