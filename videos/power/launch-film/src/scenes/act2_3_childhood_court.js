// ACT 2 — BEFORE I KNEW WHERE I WAS GOING (0:20–0:42) and ACT 3 — THE COURT (0:42–1:08)
function filmFrame(c, t, a) { // sprocketed archival frame edges for the childhood photographs
  if (a <= 0) return; c.save(); c.globalAlpha = a; const m = 60 * S;
  c.fillStyle = '#0a0907'; c.fillRect(0, 0, m, H); c.fillRect(W - m, 0, m, H);
  c.fillStyle = 'rgba(200,190,170,0.25)'; const off = (t * 24 * 18 * S) % (64 * S);
  for (let y = -64 * S; y < H + 64 * S; y += 64 * S) { c.beginPath(); c.roundRect(18 * S, y + off, 24 * S, 34 * S, 5 * S); c.roundRect(W - 42 * S, y + off, 24 * S, 34 * S, 5 * S); c.fill(); }
  c.restore();
}
function act2(c, t) {
  bg(c, '#000');
  const fade = seg(t, 20.4, 22.4);
  // childhood with twin (2017): slow, gentle pull-back, memory opening up
  if (t < 28.6) {
    const k = eIOS(seg(t, 20.4, 28.6)); const [bx, by] = breathe(t, 5, 2);
    c.save(); c.globalAlpha = fade * (1 - seg(t, 27.6, 28.6)); c.translate(bx, by);
    photo(c, SLOTS.img05, k, [.5, .33, 1.18], [.5, .4, 1.0], { tone: ['#3a2e24', '#15100c'] }); c.restore();
  }
  // first trophy: open on the cup, then reveal the academy and the coach
  if (t > 27.6 && t < 34.2) {
    const k = eIOC(seg(t, 27.8, 33.6)); const [bx, by] = breathe(t, 8, 2);
    c.save(); c.globalAlpha = seg(t, 27.6, 28.6) * (1 - seg(t, 33.2, 34.2)); c.translate(bx, by);
    photo(c, SLOTS.img08, k, [.62, .56, 1.7], [.5, .45, 1.0], { tone: ['#3a2e24', '#15100c'] }); c.restore();
  }
  // a trophy on clay, beside the coach
  if (t > 33.2 && t < 42.2) {
    const k = eIOS(seg(t, 33.2, 41.6)); const [bx, by] = breathe(t, 9, 2);
    c.save(); c.globalAlpha = seg(t, 33.2, 34.2); c.translate(bx, by);
    photo(c, SLOTS.img09, k, [.42, .5, 1.3], [.48, .47, 1.06], { tone: ['#3a2e24', '#15100c'] }); c.restore();
  }
  // childhood → present: a warm light passes through the frame; the archival frame falls away and IMAGE 04 is underneath
  if (t > 38.6) {
    const k = seg(t, 38.6, 41.6), x = lerp(-.4, 1.4, eIOS(k)) * W;
    c.save(); c.globalAlpha = eIOS(seg(t, 39.4, 41.2)); act3(c, t); c.restore();
    c.save(); c.globalCompositeOperation = 'screen'; const g = c.createLinearGradient(x - 500 * S, 0, x + 500 * S, 0);
    g.addColorStop(0, 'rgba(255,170,90,0)'); g.addColorStop(.45, `rgba(255,190,120,${.55 * Math.sin(k * Math.PI)})`); g.addColorStop(.5, `rgba(255,236,205,${.85 * Math.sin(k * Math.PI)})`); g.addColorStop(.55, `rgba(255,190,120,${.55 * Math.sin(k * Math.PI)})`); g.addColorStop(1, 'rgba(255,170,90,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  filmFrame(c, t, fade * (1 - seg(t, 39.6, 41.0)));
  dust(c, t, 24, .35 * (1 - seg(t, 39.5, 41)));
  vignette(c, .65);
}
// a single court line drawing itself across the frame — the visual bridge between tennis photographs
function courtLine(c, t, t0, dir = 1) {
  const k = seg(t, t0 - .55, t0 + .1); if (k <= 0 || k >= 1) return;
  c.save(); c.strokeStyle = 'rgba(250,246,238,0.9)'; c.lineWidth = 5 * S; c.shadowColor = 'rgba(255,240,220,0.8)'; c.shadowBlur = 12 * S;
  const x0 = dir > 0 ? -50 : W + 50, x1 = lerp(x0, dir > 0 ? W + 50 : -50, eIOC(k));
  c.beginPath(); c.moveTo(x0, H * .78 + (dir > 0 ? 0 : -60 * S)); c.lineTo(x1, H * .78 - (x1 - x0) * .05 * dir); c.stroke(); c.restore();
}
function act3(c, t) {
  bg(c, '#000');
  // night court: let it breathe; slow push-in on the subject
  if (t < 50.9) { const k = eIOS(seg(t, 39.6, 50.8)); const [bx, by] = breathe(t, 4, 2.5);
    c.save(); c.translate(bx, by); photo(c, SLOTS.img04, k, [.42, .44, 1.12], [.36, .4, 1.34], { tone: ['#2b2218', '#0b0a0c'] }); c.restore(); }
  // 2024 J300 tournament: wide, then a patient push toward the eyes and the "2024"
  if (t > 50.4 && t < 58.9) { const k = eIOS(seg(t, 50.4, 58.9)); const [bx, by] = breathe(t, 6, 2);
    c.save(); c.globalAlpha = seg(t, 50.4, 51.0); c.translate(bx, by); photo(c, SLOTS.img06, k, [.5, .44, 1.0], [.6, .3, 1.32], { tone: ['#6b3420', '#2a120a'] }); c.restore(); }
  // forehand on clay: tight on the stroke, then the whole court opens; a restrained jolt on the hit (62.1)
  if (t > 58.4 && t < 68.2) { const k = eOC(seg(t, 58.4, 66.2)); const jolt = Math.exp(-Math.max(0, t - 62.1) * 9) * (t > 62.1 ? 1 : 0);
    c.save(); c.globalAlpha = seg(t, 58.4, 58.9); c.translate(noise1(t * 40) * 6 * S * jolt, noise1(t * 37 + 3) * 6 * S * jolt);
    photo(c, SLOTS.img07, k, [.6, .47, 1.9], [.57, .48, 1.2], { tone: ['#7a3a22', '#2a120a'] }); c.restore(); }
  courtLine(c, t, 50.75, 1); courtLine(c, t, 58.75, -1);
  vignette(c, .6);
}
// the tennis ball: rendered, not filmed — it crosses the frame and carries the cut into Act 4 (66.2–68.0)
function tennisBall(c, x, y, r, spin) {
  c.save(); c.translate(x, y); c.rotate(spin);
  const g = c.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r); g.addColorStop(0, '#f4ff8a'); g.addColorStop(.55, '#cfe23a'); g.addColorStop(1, '#6f7a12');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,245,0.85)'; c.lineWidth = r * .09; c.beginPath(); c.arc(-r * 1.35, 0, r * 1.05, -.75, .75); c.stroke(); c.beginPath(); c.arc(r * 1.35, 0, r * 1.05, Math.PI - .75, Math.PI + .75); c.stroke();
  c.fillStyle = 'rgba(255,255,230,0.06)'; for (let i = 0; i < 60; i++) { const a = hs(i) * 6.28, d = hs(i + 1) * r; c.fillRect(Math.cos(a) * d, Math.sin(a) * d, r * .04, r * .04); }
  c.restore();
}
function ballTransition(c, t, from, to) {
  const k = seg(t, 66.2, 67.9), x = lerp(-.15, 1.15, eIOC(k)) * W, y = H * (.62 - .18 * Math.sin(k * Math.PI)), r = lerp(26, 90, Math.sin(k * Math.PI)) * S;
  LX1.save(); from(LX1, t); LX1.restore(); LX2.save(); to(LX2, t); LX2.restore();
  c.drawImage(L1, 0, 0); c.save(); c.beginPath(); c.rect(0, 0, x, H); c.clip(); c.drawImage(L2, 0, 0); c.restore();
  for (let i = 6; i > 0; i--) { c.globalAlpha = .07 * (7 - i) / 6; tennisBall(c, x - i * 26 * S, y + i * 3 * S, r, -k * 14); } c.globalAlpha = 1;
  tennisBall(c, x, y, r, -k * 14);
}
