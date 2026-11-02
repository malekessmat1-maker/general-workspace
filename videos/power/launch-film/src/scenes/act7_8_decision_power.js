// ACT 7 — THE DECISION (2:09.5–2:19.5) and ACT 8 — POWER (2:19.5–2:40)
function act7(c, t) {
  bg(c, '#000');
  // pure black; one line at a time. Nothing else.
  line(c, 'BUT THIS TIME...', W / 2, H / 2 + 14 * S, t, 131.0, 133.7, { size: 46 * S, w: 300, ls: 12 * S, col: '#efece6' });
  line(c, 'I DECIDED TO STOP WAITING.', W / 2, H / 2 + 14 * S, t, 134.0, 136.7, { size: 46 * S, w: 300, ls: 12 * S, col: '#efece6' });
  line(c, 'AND START BUILDING.', W / 2, H / 2 + 14 * S, t, 137.0, 138.95, { size: 46 * S, w: 400, ls: 12 * S, col: '#ffffff', outDur: .35 });
  // the strongest cut in the film: a red line opens the black like the folder that opens POWER
  if (t > 138.97) { const k = eOC(seg(t, 138.97, 139.35)); c.save(); c.fillStyle = BRAND.red; c.shadowColor = BRAND.red; c.shadowBlur = 30 * S; c.fillRect(W / 2 - W / 2 * k, H / 2 - 1.5 * S, W * k, 3 * S); c.restore(); }
}
// 3D screen (perspective warp of a real website capture) — shared with the social cuts
function screen3d(c, img, o) {
  const w = o.w, h = w * (img ? img.height / img.width : .625), f = 1800 * S, z0 = o.z || 0;
  const cr = Math.cos(o.ry || 0), sr = Math.sin(o.ry || 0), cp = Math.cos(o.rx || 0), sp = Math.sin(o.rx || 0);
  const P = (u, v) => { let x = (u - .5) * w, y = (v - .5) * h, z = 0; [x, z] = [x * cr + z * sr, -x * sr + z * cr]; [y, z] = [y * cp - z * sp, y * sp + z * cp]; z += f + z0; return [o.cx + x * f / z, o.cy + y * f / z]; };
  const q = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
  c.save(); c.filter = `blur(${40 * S}px)`; c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x + 30 * S, y + 50 * S) : c.moveTo(x + 30 * S, y + 50 * S)); c.fill(); c.restore();
  if (img) { const GX = 14, GY = 9, iw = img.width, ih = img.height;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const u0 = i / GX, u1 = (i + 1) / GX, v0 = j / GY, v1 = (j + 1) / GY, p00 = P(u0, v0), p10 = P(u1, v0), p01 = P(u0, v1), p11 = P(u1, v1);
      for (const tri of [[[u0, v0, p00], [u1, v0, p10], [u0, v1, p01]], [[u1, v0, p10], [u1, v1, p11], [u0, v1, p01]]]) {
        const [[ua, va, A], [ub, vb, B], [uc, vc, Cc]] = tri, sx0 = ua * iw, sy0 = va * ih, sx1 = ub * iw, sy1 = vb * ih, sx2 = uc * iw, sy2 = vc * ih;
        const den = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1); if (!den) continue;
        const a = (A[0] * (sy1 - sy2) + B[0] * (sy2 - sy0) + Cc[0] * (sy0 - sy1)) / den, b = (A[1] * (sy1 - sy2) + B[1] * (sy2 - sy0) + Cc[1] * (sy0 - sy1)) / den;
        const cc = (A[0] * (sx2 - sx1) + B[0] * (sx0 - sx2) + Cc[0] * (sx1 - sx0)) / den, d = (A[1] * (sx2 - sx1) + B[1] * (sx0 - sx2) + Cc[1] * (sx1 - sx0)) / den;
        const e = (A[0] * (sx1 * sy2 - sx2 * sy1) + B[0] * (sx2 * sy0 - sx0 * sy2) + Cc[0] * (sx0 * sy1 - sx1 * sy0)) / den, ff = (A[1] * (sx1 * sy2 - sx2 * sy1) + B[1] * (sx2 * sy0 - sx0 * sy2) + Cc[1] * (sx0 * sy1 - sx1 * sy0)) / den;
        const mx = (A[0] + B[0] + Cc[0]) / 3, my = (A[1] + B[1] + Cc[1]) / 3, gr = 1.035;
        c.save(); c.beginPath(); c.moveTo(mx + (A[0] - mx) * gr, my + (A[1] - my) * gr); c.lineTo(mx + (B[0] - mx) * gr, my + (B[1] - my) * gr); c.lineTo(mx + (Cc[0] - mx) * gr, my + (Cc[1] - my) * gr); c.closePath(); c.clip(); c.setTransform(a, b, cc, d, e, ff);
        const M = 14, bx = Math.max(0, Math.min(sx0, sx1, sx2) - M), by = Math.max(0, Math.min(sy0, sy1, sy2) - M), bw = Math.min(iw, Math.max(sx0, sx1, sx2) + M) - bx, bh = Math.min(ih, Math.max(sy0, sy1, sy2) + M) - by;
        c.drawImage(img, bx, by, bw, bh, bx, by, bw, bh); c.restore(); } } }
  c.save(); c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1.5 * S; c.stroke(); c.clip();
  const gx = q[0][0] + (q[1][0] - q[0][0]) * (o.glare ?? .3), g = c.createLinearGradient(gx - 300 * S, q[0][1], gx + 300 * S, q[3][1]); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
}
function stage(c, t) { // a dark, controlled studio: one red key light, a faint floor
  bg(c, '#070708'); const g = c.createRadialGradient(W * .5, H * 1.05, 0, W * .5, H * 1.05, 1100 * S); g.addColorStop(0, 'rgba(227,23,55,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(W * .5, -H * .2, 0, W * .5, -H * .2, 1300 * S); g2.addColorStop(0, 'rgba(255,255,255,0.07)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
}
const SERVICES = ['Long-form editing', 'Short-form editing', 'Motion design', 'Content strategy', 'Content production support', 'Distribution'];
function act8(c, t) {
  // 139.5–146: the black opens on POWER's own intro — the red folder is clicked open (real capture)
  if (t < 146.2) {
    const lt = t - 139.35, open = eOC(seg(t, 139.35, 139.9)), img = getSeq('intro', .2 + lt * .98);
    bg(c, '#000'); c.save(); c.beginPath(); c.rect(0, H / 2 - H / 2 * open, W, H * open); c.clip();
    if (img) { const z = 1.0 + lt * .012, [cw, ch] = coverRect(img.width, img.height, W, H); c.drawImage(img, W / 2 - cw * z / 2, H / 2 - ch * z / 2, cw * z, ch * z); }
    c.restore();
    if (t > 145.4) { c.fillStyle = `rgba(7,7,8,${seg(t, 145.4, 146.2)})`; c.fillRect(0, 0, W, H); }
    return;
  }
  stage(c, t);
  // 146–149.6: the hero, on a floating screen
  if (t < 149.9) { const lt = t - 146.0, k = eOC(seg(lt, 0, 1.4));
    screen3d(c, getSeq('hero', .3 + lt), { cx: W * .5, cy: H * .48 + (1 - k) * 50 * S, w: lerp(1000, 1320, k) * S, z: (1 - k) * 600 * S, ry: lerp(.35, -.04, k), rx: .06, glare: .2 + lt * .15 }); }
  // 149.6–152.4: services, with the six real disciplines set beside it
  else if (t < 152.5) { const lt = t - 149.6;
    screen3d(c, getSeq('process', 1.2 + lt * 1.1), { cx: W * .62, cy: H * .47, w: 1080 * S, ry: -.3, rx: .05, glare: .5 });
    SERVICES.forEach((s, i) => line(c, s, 150 * S, H * .3 + i * 62 * S, t, 149.75 + i * .16, 152.5, { size: 34 * S, w: 400, align: 'left', col: i === 0 ? '#ffffff' : '#cfcdc8', rise: 6, inDur: .5, outDur: .25 }));
    T(c, 'SIX DISCIPLINES · ONE STUDIO', 150 * S, H * .3 - 70 * S, { fam: MONO, size: 17 * S, w: 500, ls: 5 * S, align: 'left', col: BRAND.red, a: seg(t, 149.7, 150.1) }); }
  // 152.4: "This is POWER." — the mark lands with the sonic logo
  else if (t < 154.6) { bg(c, '#000'); const k = eOC(seg(t, 152.45, 153.1)); powerLogo(c, W / 2, H / 2, lerp(150, 120, k) * S, { col: '#ffffff', a: seg(t, 152.45, 152.75) });
    if (t > 152.45 && t < 153.0) { c.fillStyle = `rgba(227,23,55,${.25 * (1 - seg(t, 152.45, 153.0))})`; c.fillRect(0, 0, W, H); } }
  // 154.6–160: the final frame — simple, confident, iconic
  else { bg(c, '#000');
    line(c, 'EVERYTHING HAS A BEGINNING.', W / 2, H * .42, t, 154.7, 999, { size: 40 * S, w: 300, ls: 12 * S, col: '#efece6' });
    line(c, 'THIS IS OURS.', W / 2, H * .42 + 70 * S, t, 155.9, 999, { size: 40 * S, w: 500, ls: 12 * S, col: '#ffffff' });
    const a = seg(t, 157.0, 157.8); if (a > 0) powerLogo(c, W / 2, H * .66, 64 * S, { col: '#ffffff', a });
    line(c, 'power-studio.vercel.app', W / 2, H * .66 + 92 * S, t, 157.6, 999, { fam: MONO, size: 20 * S, w: 500, ls: 3 * S, col: BRAND.grey });
  }
  vignette(c, .5);
}
