// Flexbox layout with React Native semantics (column by default, border-box sizes).
// Written for this engine: no DOM, no WASM, just numbers in and boxes out.
import { measureTextNode, finalizeTextNode } from './text.js';

const UNDEF = 0, EXACT = 1, AT_MOST = 2;

/** Resolve a length (number, '12px', '50%', 'auto') to a number, or undefined for auto. */
export function len(v, ref) {
  if (typeof v === 'number') return isFinite(v) ? v : undefined;
  if (typeof v === 'string') {
    const t = v.trim();
    if (t === '' || t === 'auto') return undefined;
    const n = parseFloat(t);
    if (!isFinite(n)) return undefined;
    if (t.endsWith('%')) return ref !== undefined && isFinite(ref) ? (ref * n) / 100 : undefined;
    // Viewport units resolve against the frame (they reach here inside shorthands such as '6vh 6vw').
    if (t.endsWith('vw')) return (n * frameW) / 100;
    if (t.endsWith('vh')) return (n * frameH) / 100;
    if (t.endsWith('vmin')) return (n * Math.min(frameW, frameH)) / 100;
    if (t.endsWith('vmax')) return (n * Math.max(frameW, frameH)) / 100;
    if (t.endsWith('rem')) return n * 16;
    return n;
  }
  return undefined;
}
let frameW = 0;
let frameH = 0;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function aspectOf(v) {
  if (typeof v === 'number') return v > 0 && isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const m = /^\s*([\d.]+)\s*\/\s*([\d.]+)\s*$/.exec(v);
    if (m) return Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : 0;
    const n = parseFloat(v);
    return n > 0 && isFinite(n) ? n : 0;
  }
  return 0;
}

function box4(v) {
  // CSS shorthand '10px 20px' -> [top, right, bottom, left]
  if (typeof v !== 'string' || !/\s/.test(v.trim())) return null;
  const p = v.trim().split(/\s+/);
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  if (p.length === 3) return [p[0], p[1], p[2], p[1]];
  if (p.length >= 4) return [p[0], p[1], p[2], p[3]];
  return null;
}

/** Padding, border and margin of a node in pixels. Percentages resolve against the parent's width. */
export function edges(node, pw) {
  const s = node.style;
  const P = (v) => { const r = len(v, pw); return r === undefined ? 0 : Math.max(0, r); };
  const M = (v) => { const r = len(v, pw); return r === undefined ? 0 : r; };
  let pa = s.padding, ma = s.margin;
  const p4 = box4(pa), m4 = box4(ma);
  const pH = s.paddingHorizontal ?? s.paddingInline, pV = s.paddingVertical ?? s.paddingBlock;
  const mH = s.marginHorizontal ?? s.marginInline, mV = s.marginVertical ?? s.marginBlock;
  const bw = len(s.borderWidth) || 0;
  return {
    pt: P(s.paddingTop ?? pV ?? (p4 ? p4[0] : pa)),
    pr: P(s.paddingRight ?? s.paddingEnd ?? pH ?? (p4 ? p4[1] : pa)),
    pb: P(s.paddingBottom ?? pV ?? (p4 ? p4[2] : pa)),
    pl: P(s.paddingLeft ?? s.paddingStart ?? pH ?? (p4 ? p4[3] : pa)),
    mt: M(s.marginTop ?? mV ?? (m4 ? m4[0] : ma)),
    mr: M(s.marginRight ?? s.marginEnd ?? mH ?? (m4 ? m4[1] : ma)),
    mb: M(s.marginBottom ?? mV ?? (m4 ? m4[2] : ma)),
    ml: M(s.marginLeft ?? s.marginStart ?? mH ?? (m4 ? m4[3] : ma)),
    bt: Math.max(0, len(s.borderTopWidth) ?? bw),
    br: Math.max(0, len(s.borderRightWidth) ?? bw),
    bb: Math.max(0, len(s.borderBottomWidth) ?? bw),
    bl: Math.max(0, len(s.borderLeftWidth) ?? bw),
  };
}

function naturalSize(node) {
  if (node.type === 'Svg') {
    const p = node.props;
    let w = len(p.width), h = len(p.height);
    const vb = typeof p.viewBox === 'string' ? p.viewBox.trim().split(/[\s,]+/).map(Number) : null;
    if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      if (w === undefined && h !== undefined) w = (h * vb[2]) / vb[3];
      else if (h === undefined && w !== undefined) h = (w * vb[3]) / vb[2];
      else if (w === undefined && h === undefined) { w = vb[2]; h = vb[3]; }
    }
    return { w: w || 0, h: h || 0 };
  }
  return node._nat || { w: 0, h: 0 };
}

function measureLeaf(node, iw, WM, ih, HM) {
  const nat = naturalSize(node);
  let w = nat.w, h = nat.h;
  const ratio = nat.w > 0 && nat.h > 0 ? nat.w / nat.h : 0;
  if (WM === EXACT && HM !== EXACT) { w = iw; h = ratio ? iw / ratio : nat.h; }
  else if (HM === EXACT && WM !== EXACT) { h = ih; w = ratio ? ih * ratio : nat.w; }
  else if (WM === EXACT && HM === EXACT) { w = iw; h = ih; }
  else {
    if (WM === AT_MOST && w > iw) { w = iw; if (ratio) h = w / ratio; }
    if (HM === AT_MOST && h > ih) { h = ih; if (ratio) w = h * ratio; }
  }
  return { w, h };
}

function measureNode(node, aw, wm, ah, hm, pw, ph) {
  const key = aw + '|' + wm + '|' + ah + '|' + hm + '|' + pw + '|' + ph;
  const cache = node._mc || (node._mc = []);
  for (const c of cache) {
    if (c.key === key) { node._mw = c.w; node._mh = c.h; return; }
  }
  const s = node.style;
  const e = edges(node, pw);
  const sw = len(s.width, pw), sh = len(s.height, ph);
  const minW = len(s.minWidth, pw) ?? 0, maxW = len(s.maxWidth, pw) ?? Infinity;
  const minH = len(s.minHeight, ph) ?? 0, maxH = len(s.maxHeight, ph) ?? Infinity;
  let W, WM, H, HM;
  if (wm === EXACT) { W = aw; WM = EXACT; } else if (sw !== undefined) { W = sw; WM = EXACT; } else { W = aw; WM = aw === undefined ? UNDEF : wm; }
  if (hm === EXACT) { H = ah; HM = EXACT; } else if (sh !== undefined) { H = sh; HM = EXACT; } else { H = ah; HM = ah === undefined ? UNDEF : hm; }
  const ar = aspectOf(s.aspectRatio);
  if (ar) {
    if (WM === EXACT && HM !== EXACT) { H = W / ar; HM = EXACT; }
    else if (HM === EXACT && WM !== EXACT) { W = H * ar; WM = EXACT; }
  }
  if (WM === EXACT) W = clamp(W, minW, maxW);
  else if (maxW < Infinity) { if (WM === UNDEF) { W = maxW; WM = AT_MOST; } else W = Math.min(W, maxW); }
  if (HM === EXACT) H = clamp(H, minH, maxH);
  else if (maxH < Infinity) { if (HM === UNDEF) { H = maxH; HM = AT_MOST; } else H = Math.min(H, maxH); }

  const padX = e.pl + e.pr + e.bl + e.br, padY = e.pt + e.pb + e.bt + e.bb;
  const iw = WM === UNDEF ? undefined : Math.max(0, W - padX);
  const ih = HM === UNDEF ? undefined : Math.max(0, H - padY);
  let content;
  if (node.type === 'Text') content = measureTextNode(node, iw, WM, ih, HM);
  else if (node.type === 'View') content = flex(node, e, iw, WM, ih, HM, false);
  else content = measureLeaf(node, iw, WM, ih, HM);
  const ow = WM === EXACT ? W : clamp(content.w + padX, minW, maxW);
  let oh = HM === EXACT ? H : clamp(content.h + padY, minH, maxH);
  if (ar && HM !== EXACT && WM !== EXACT && node.type !== 'Text' && content.h === 0) oh = clamp(ow / ar, minH, maxH);
  node._mw = ow;
  node._mh = oh;
  if (cache.length > 5) cache.shift();
  cache.push({ key, w: ow, h: oh });
}

function hasDefinite(v, ref) {
  return len(v, ref) !== undefined;
}

function flex(node, e, iw, wm, ih, hm, perform) {
  const s = node.style;
  const dir = s.flexDirection || 'column';
  const row = dir === 'row' || dir === 'row-reverse';
  const rev = dir === 'row-reverse' || dir === 'column-reverse';
  const wrap = s.flexWrap === 'wrap' || s.flexWrap === 'wrap-reverse';
  const gAll = len(s.gap);
  const gRow = len(s.rowGap) ?? gAll ?? 0, gCol = len(s.columnGap) ?? gAll ?? 0;
  const gapMain = row ? gCol : gRow, gapCross = row ? gRow : gCol;
  const mainAvail = row ? iw : ih, mainMode = row ? wm : hm;
  const crossAvail = row ? ih : iw, crossMode = row ? hm : wm;
  const pw = wm === EXACT ? iw : undefined, ph = hm === EXACT ? ih : undefined;
  const alignItems = s.alignItems || 'stretch';

  const items = [];
  const abs = [];
  for (const k of node.children) {
    const ks = k.style;
    if (ks.display === 'none') { k.x = 0; k.y = 0; k.w = 0; k.h = 0; k._hidden = true; continue; }
    if (ks.position === 'absolute' || ks.position === 'fixed') { abs.push(k); continue; }
    const ke = edges(k, pw);
    const fl = typeof ks.flex === 'number' ? ks.flex : typeof ks.flex === 'string' ? parseFloat(ks.flex) : undefined;
    const grow = len(ks.flexGrow) ?? (fl > 0 ? fl : 0);
    const shrink = len(ks.flexShrink) ?? (fl > 0 ? 1 : fl < 0 ? -fl : k.type === 'Text' ? 1 : 0);
    const it = {
      node: k, e: ke, grow, shrink,
      // Margins are physical, so a reversed axis swaps which one leads.
      mS: row ? (rev ? ke.mr : ke.ml) : (rev ? ke.mb : ke.mt), mE: row ? (rev ? ke.ml : ke.mr) : (rev ? ke.mt : ke.mb),
      cS: row ? ke.mt : ke.ml, cE: row ? ke.mb : ke.mr,
      align: ks.alignSelf && ks.alignSelf !== 'auto' ? ks.alignSelf : alignItems,
      minMain: len(row ? ks.minWidth : ks.minHeight, row ? pw : ph) ?? 0,
      maxMain: len(row ? ks.maxWidth : ks.maxHeight, row ? pw : ph) ?? Infinity,
      crossFixed: hasDefinite(row ? ks.height : ks.width, row ? ph : pw),
      frozen: false, main: 0, cross: 0, basis: 0, hyp: 0,
    };
    // Flex basis
    const fbv = ks.flexBasis !== undefined && ks.flexBasis !== 'auto' ? len(ks.flexBasis, mainMode === EXACT ? mainAvail : undefined) : undefined;
    const mainStyle = len(row ? ks.width : ks.height, row ? pw : ph);
    if (fbv !== undefined) it.basis = fbv;
    else if (fl > 0 && ks.flexBasis === undefined && mainMode === EXACT) it.basis = 0;
    else if (mainStyle !== undefined) it.basis = mainStyle;
    else {
      const cc = crossConstraint(it);
      if (row) { measureNode(k, undefined, UNDEF, cc[0], cc[1], pw, ph); it.basis = k._mw; }
      else { measureNode(k, cc[0], cc[1], undefined, UNDEF, pw, ph); it.basis = k._mh; }
    }
    it.hyp = clamp(it.basis, it.minMain, it.maxMain);
    items.push(it);
  }

  function crossConstraint(it) {
    if (crossAvail === undefined || crossMode === UNDEF) return [undefined, UNDEF];
    const a = Math.max(0, crossAvail - it.cS - it.cE);
    if (it.align === 'stretch' && crossMode === EXACT && !wrap && !it.crossFixed) return [a, EXACT];
    return [a, AT_MOST];
  }

  // Break into lines
  const lines = [];
  if (!wrap || mainAvail === undefined || mainMode === UNDEF) lines.push({ items });
  else {
    let line = [], used = 0;
    for (const it of items) {
      const sz = it.hyp + it.mS + it.mE;
      if (line.length && used + gapMain + sz > mainAvail + 0.01) { lines.push({ items: line }); line = []; used = 0; }
      used += (line.length ? gapMain : 0) + sz;
      line.push(it);
    }
    lines.push({ items: line });
  }

  let contentMain = 0, contentCross = 0;
  for (const line of lines) {
    const L = line.items;
    let used = gapMain * Math.max(0, L.length - 1);
    for (const it of L) { it.main = it.hyp; used += it.hyp + it.mS + it.mE; }
    const target = mainMode === EXACT ? mainAvail : mainMode === AT_MOST ? Math.min(used, mainAvail) : used;
    let free = target - used;
    if (free > 0.001 && mainMode === EXACT) {
      let active = L.filter((it) => it.grow > 0);
      let guard = 0;
      while (active.length && free > 0.001 && guard++ < 20) {
        const total = active.reduce((a, it) => a + it.grow, 0);
        let taken = 0, froze = false;
        for (const it of active) {
          if (it.main + (free * it.grow) / total > it.maxMain) { taken += it.maxMain - it.main; it.main = it.maxMain; it.frozen = true; froze = true; }
        }
        if (froze) { free -= taken; active = active.filter((it) => !it.frozen); continue; }
        for (const it of active) it.main += (free * it.grow) / total;
        free = 0;
      }
    } else if (free < -0.001) {
      let active = L.filter((it) => it.shrink > 0 && it.hyp > 0);
      let guard = 0;
      while (active.length && free < -0.001 && guard++ < 20) {
        const total = active.reduce((a, it) => a + it.shrink * it.hyp, 0);
        if (!(total > 0)) break;
        let given = 0, froze = false;
        for (const it of active) {
          if (it.main + (free * it.shrink * it.hyp) / total < it.minMain) { given += it.main - it.minMain; it.main = it.minMain; it.frozen = true; froze = true; }
        }
        if (froze) { free += given; active = active.filter((it) => !it.frozen); continue; }
        for (const it of active) it.main += (free * it.shrink * it.hyp) / total;
        free = 0;
      }
    }
    // Cross sizes
    let lineCross = 0;
    for (const it of L) {
      const k = it.node;
      const cc = crossConstraint(it);
      if (row) { measureNode(k, it.main, EXACT, cc[0], cc[1], pw, ph); it.cross = k._mh; }
      else { measureNode(k, cc[0], cc[1], it.main, EXACT, pw, ph); it.cross = k._mw; }
      lineCross = Math.max(lineCross, it.cross + it.cS + it.cE);
    }
    line.cross = lineCross;
    let usedMain = gapMain * Math.max(0, L.length - 1);
    for (const it of L) usedMain += it.main + it.mS + it.mE;
    line.used = usedMain;
    contentMain = Math.max(contentMain, usedMain);
    contentCross += lineCross;
  }
  contentCross += gapCross * Math.max(0, lines.length - 1);
  if (lines.length === 1 && crossMode === EXACT) lines[0].cross = crossAvail;

  if (wrap) {
    // Stretch items to the height of their line once the line is known.
    for (const line of lines) {
      for (const it of line.items) {
        if (it.align !== 'stretch' || it.crossFixed) continue;
        const a = Math.max(0, line.cross - it.cS - it.cE);
        const k = it.node;
        if (row) { measureNode(k, it.main, EXACT, a, EXACT, pw, ph); it.cross = k._mh; }
        else { measureNode(k, a, EXACT, it.main, EXACT, pw, ph); it.cross = k._mw; }
      }
    }
  }

  if (perform) {
    const innerMain = mainAvail, innerCross = crossAvail;
    const justify = s.justifyContent || 'flex-start';
    const ac = s.alignContent || 'flex-start';
    let crossPos = 0;
    if (lines.length > 1) {
      const freeC = innerCross - contentCross;
      if (ac === 'center') crossPos = freeC / 2;
      else if (ac === 'flex-end' || ac === 'end') crossPos = freeC;
    }
    for (const line of lines) {
      const L = line.items;
      const n = L.length;
      const free = innerMain - line.used;
      let lead = 0, between = 0;
      if (justify === 'center') lead = free / 2;
      else if (justify === 'flex-end' || justify === 'end') lead = free;
      else if (justify === 'space-between') between = n > 1 && free > 0 ? free / (n - 1) : 0;
      else if (justify === 'space-around') { if (free > 0 && n) { between = free / n; lead = between / 2; } }
      else if (justify === 'space-evenly') { if (free > 0) { between = free / (n + 1); lead = between; } }
      let maxBase = 0;
      if (row) for (const it of L) if (it.align === 'baseline') maxBase = Math.max(maxBase, it.cS + baselineOf(it));
      let pos = lead;
      for (const it of L) {
        const k = it.node;
        pos += it.mS;
        const mainPos = rev ? innerMain - pos - it.main : pos;
        pos += it.main + it.mE + gapMain + between;
        let cpos;
        const al = it.align;
        if (al === 'center') cpos = it.cS + (line.cross - it.cross - it.cS - it.cE) / 2;
        else if (al === 'flex-end' || al === 'end') cpos = line.cross - it.cross - it.cE;
        else if (al === 'baseline' && row) cpos = maxBase - baselineOf(it);
        else cpos = it.cS;
        cpos += crossPos;
        k.x = e.bl + e.pl + (row ? mainPos : cpos);
        k.y = e.bt + e.pt + (row ? cpos : mainPos);
        k._pw = pw;
        k._hidden = false;
        layoutNode(k, row ? it.main : it.cross, row ? it.cross : it.main);
      }
      crossPos += line.cross + gapCross;
    }

    // Absolutely positioned children sit in the padding box.
    const cbW = iw + e.pl + e.pr, cbH = ih + e.pt + e.pb;
    for (const k of abs) {
      const ks = k.style;
      const ke = edges(k, cbW);
      const inset = ks.inset;
      const l = len(ks.left ?? ks.start ?? inset, cbW), r = len(ks.right ?? ks.end ?? inset, cbW);
      const t = len(ks.top ?? inset, cbH), b = len(ks.bottom ?? inset, cbH);
      let w = len(ks.width, cbW), hh = len(ks.height, cbH);
      if (w === undefined && l !== undefined && r !== undefined) w = Math.max(0, cbW - l - r - ke.ml - ke.mr);
      if (hh === undefined && t !== undefined && b !== undefined) hh = Math.max(0, cbH - t - b - ke.mt - ke.mb);
      const aw = w !== undefined ? w : Math.max(0, cbW - (l || 0) - (r || 0) - ke.ml - ke.mr);
      const ah = hh !== undefined ? hh : Math.max(0, cbH - (t || 0) - (b || 0) - ke.mt - ke.mb);
      measureNode(k, aw, w !== undefined ? EXACT : AT_MOST, ah, hh !== undefined ? EXACT : AT_MOST, cbW, cbH);
      const kw = k._mw, kh = k._mh;
      const selfAlign = ks.alignSelf && ks.alignSelf !== 'auto' ? ks.alignSelf : alignItems;
      const justify = s.justifyContent || 'flex-start';
      const hAlign = row ? justify : selfAlign, vAlign = row ? selfAlign : justify;
      let x, y;
      if (l !== undefined) x = l + ke.ml;
      else if (r !== undefined) x = cbW - r - kw - ke.mr;
      else if (hAlign === 'center') x = e.pl + (iw - kw) / 2;
      else if (hAlign === 'flex-end' || hAlign === 'end') x = e.pl + iw - kw - ke.mr;
      else x = e.pl + ke.ml;
      if (t !== undefined) y = t + ke.mt;
      else if (b !== undefined) y = cbH - b - kh - ke.mb;
      else if (vAlign === 'center') y = e.pt + (ih - kh) / 2;
      else if (vAlign === 'flex-end' || vAlign === 'end') y = e.pt + ih - kh - ke.mb;
      else y = e.pt + ke.mt;
      k.x = e.bl + x;
      k.y = e.bt + y;
      k._pw = cbW;
      k._hidden = false;
      layoutNode(k, kw, kh);
    }
  }

  return row ? { w: contentMain, h: contentCross } : { w: contentCross, h: contentMain };
}

function baselineOf(it) {
  const k = it.node;
  if (k.type === 'Text' && k._baseline !== undefined) return it.e.bt + it.e.pt + k._baseline;
  return it.cross;
}

function layoutNode(node, w, h) {
  node.w = w;
  node.h = h;
  const e = edges(node, node._pw);
  node._e = e;
  const iw = Math.max(0, w - e.pl - e.pr - e.bl - e.br);
  const ih = Math.max(0, h - e.pt - e.pb - e.bt - e.bb);
  node._iw = iw;
  node._ih = ih;
  if (node.type === 'Text') finalizeTextNode(node, iw, ih);
  else if (node.type === 'View') flex(node, e, iw, EXACT, ih, EXACT, true);
}

/** Lay out a resolved tree inside a frame of the given size. Mutates nodes with x, y, w, h. */
export function layoutTree(root, width, height) {
  frameW = width;
  frameH = height;
  root.x = 0;
  root.y = 0;
  root._pw = width;
  layoutNode(root, width, height);
  return root;
}
