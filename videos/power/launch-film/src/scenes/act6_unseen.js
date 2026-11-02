// ACT 6 — THE THINGS NOBODY SAW (1:42–2:09.5). An original visual metaphor (no real past projects were supplied):
// folders that never opened, a timeline that stops halfway, a sentence that gets deleted, and all of it drifting away.
const FOLDERS = ['untitled folder', 'new idea', 'draft', 'draft (2)', 'notes', 'someday', 'final', 'final_v2', 'untitled folder 2', 'later', 'prototype', 'final_FINAL'];
function folderIcon(c, x, y, s, a, lab) {
  c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#2a2b30'; c.beginPath(); c.roundRect(-60, -40, 50, 16, 5); c.fill(); c.beginPath(); c.roundRect(-60, -30, 120, 78, 9); c.fill();
  c.fillStyle = '#34363c'; c.beginPath(); c.roundRect(-60, -18, 120, 66, 9); c.fill();
  c.restore(); T(c, lab, x, y + 78 * s, { fam: MONO, size: 15 * s, w: 400, col: '#a9a7a2', a: a * .9 });
}
function act6(c, t) {
  bg(c, '#050506');
  // 102–109.6: a desktop of folders that never opened — each one dims in turn
  if (t < 110.2) {
    const a = seg(t, 102.0, 103.0) * (1 - seg(t, 109.4, 110.2)), drift = (t - 102) * 6 * S;
    FOLDERS.forEach((lab, i) => { const col = i % 4, row = Math.floor(i / 4), x = W / 2 + (col - 1.5) * 300 * S - drift, y = H / 2 + (row - 1) * 230 * S - 40 * S;
      const dim = 1 - .75 * seg(t, 103.2 + i * .45, 104.2 + i * .45); folderIcon(c, x, y, 1.15 * S, a * dim, lab); });
  }
  // 109.6–116.4: a sequence that stops halfway; the playhead stalls
  if (t > 109.4 && t < 116.8) {
    const a = seg(t, 109.4, 110.2) * (1 - seg(t, 116.0, 116.8)); c.save(); c.globalAlpha = a;
    const x0 = 240 * S, x1 = W - 240 * S, y0 = H * .38, th = 70 * S, gap = 18 * S, stop = .46;
    T(c, 'SEQUENCE 01  ·  00:00:41:12', x0, y0 - 40 * S, { fam: MONO, size: 17 * S, w: 500, ls: 3 * S, align: 'left', col: BRAND.grey });
    for (let r = 0; r < 4; r++) { const y = y0 + r * (th + gap);
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.setLineDash([8 * S, 8 * S]); c.strokeRect(x0, y, x1 - x0, th); c.setLineDash([]);
      let x = x0; for (let k = 0; k < 6; k++) { const w = (70 + hs(r * 9 + k) * 160) * S; if ((x + w - x0) / (x1 - x0) > stop + hs(r) * .08) break; c.fillStyle = r === 3 ? 'rgba(139,138,135,0.35)' : `rgba(${r === 0 ? '227,23,55' : '200,200,205'},${r === 0 ? .55 : .22})`; c.fillRect(x, y + 6 * S, w - 6 * S, th - 12 * S); x += w; } }
    const ph = x0 + (x1 - x0) * Math.min(stop, eOC(seg(t, 110.0, 113.2)) * stop); c.fillStyle = BRAND.red; c.fillRect(ph - 1.5 * S, y0 - 14 * S, 3 * S, 4 * (th + gap) + 10 * S);
    c.restore();
  }
  // 116.4–123.6: an empty document; a sentence is typed, then taken back
  if (t > 116.2 && t < 128) {
    const a = seg(t, 116.2, 117.0); c.save(); c.globalAlpha = a;
    const s = 'I want to build something that', typed = seg(t, 117.4, 120.4), del = seg(t, 121.0, 122.6), n = Math.floor(s.length * typed * (1 - del));
    font(c, 44 * S, 300); c.textAlign = 'left'; c.fillStyle = '#e8e6e2'; const x = W * .24, y = H * .5;
    c.fillText(s.slice(0, n), x, y); if (Math.floor(t * 2.2) % 2 === 0) { c.fillStyle = '#e8e6e2'; c.fillRect(x + c.measureText(s.slice(0, n)).width + 5 * S, y - 40 * S, 3 * S, 50 * S); }
    T(c, 'Untitled document', W * .24, H * .5 - 120 * S, { fam: MONO, size: 16 * S, w: 500, ls: 2 * S, align: 'left', col: BRAND.grey });
    c.restore();
    // 123.4–127.7: everything drifts apart into dust and leaves
    // "So I never showed them." — a quiet portrait surfaces behind the empty page, then leaves with it
    if (t > 122.0 && SLOTS.img15.found) { c.save(); c.globalAlpha = .42 * seg(t, 122.0, 123.4); photo(c, SLOTS.img15, eIOS(seg(t, 122, 127.6)), [.5, .4, 1.0], [.5, .38, 1.1], { filter: 'grayscale(.7) brightness(.8)' }); c.restore(); }
    if (t > 123.4) { const k = seg(t, 123.4, 127.6); c.save(); c.fillStyle = '#050506'; c.globalAlpha = eIOS(k); c.fillRect(0, 0, W, H); c.restore();
      c.save(); for (let i = 0; i < 260; i++) { const sx = W * .24 + hs(i) * 700 * S, sy = H * .5 - 40 * S + hs(i + 1) * 60 * S, d = Math.max(0, k * 1.4 - hs(i + 2) * .4);
        c.globalAlpha = Math.max(0, .7 - d * .7); c.fillStyle = '#e8e6e2'; c.fillRect(sx + d * (hs(i + 3) - .3) * 260 * S, sy - d * d * (80 + hs(i + 4) * 220) * S, 2 * S, 2 * S); } c.restore(); }
  }
  vignette(c, .7);
}
