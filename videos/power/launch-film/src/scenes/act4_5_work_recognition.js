// ACT 4 — THE WORK NOBODY SEES (1:08–1:29) and ACT 5 — A MOMENT OF RECOGNITION (1:29–1:42)
function treadmill(c, t) {
  const lt = t - 68.0, img = SLOTS.vid02.found ? getSeq('treadmill', lt + .3) : null;
  const [bx, by] = breathe(t, 2, 4);   // controlled handheld documentary float
  c.save(); c.translate(bx, by);
  if (img) { const [cw, ch] = coverRect(img.width, img.height, W, H), z = 1.05 + lt * .006; c.drawImage(img, W / 2 - cw * z / 2, H / 2 - ch * z / 2, cw * z, ch * z); }
  else photo(c, SLOTS.img12.found ? SLOTS.img12 : SLOTS.vid02, eIOS(seg(t, 68, 78)), [.5, .44, 1.0], [.5, .38, 1.14], { tone: ['#1f2224', '#0a0b0c'] });
  c.restore();
}
function act4(c, t) {
  bg(c, '#000');
  if (t < 78.0) treadmill(c, t);
  // IMAGE 01 — gym with two friends: tight on the centre, then the three of them are revealed
  if (t > 77.2 && t < 85.6) { const k = eIOC(seg(t, 77.4, 84.8)); const [bx, by] = breathe(t, 1, 2.5);
    c.save(); c.globalAlpha = seg(t, 77.2, 78.0); c.translate(bx, by); photo(c, SLOTS.img01, k, [.5, .34, 1.7], [.5, .45, 1.0], { tone: ['#25262a', '#0c0c0e'] }); c.restore(); }
  // late-night work: a quiet notebook on a screen (a metaphor, not a recreation of a real moment)
  if (t > 85.0) {
    const a = seg(t, 85.0, 85.8); c.save(); c.globalAlpha = a; bg(c, '#06070a');
    const g = c.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, 900 * S); g.addColorStop(0, 'rgba(160,170,190,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const lines = ['learn it properly.', 'practise again tomorrow.', 'start something.'], txt = lines.join('\n'), n = Math.floor(seg(t, 85.6, 88.4) * txt.length);
    let used = 0; font(c, 34 * S, 400, MONO); c.textAlign = 'left';
    lines.forEach((ln, i) => { const m = cl(n - used, 0, ln.length); used += ln.length + 1; c.fillStyle = 'rgba(232,230,226,0.82)'; c.fillText(ln.slice(0, m), W * .3, H * .4 + i * 56 * S);
      if (m < ln.length && m > 0 || (i === 2 && m === ln.length)) { if (Math.floor(t * 2.4) % 2 === 0) { c.fillStyle = BRAND.red; c.fillRect(W * .3 + c.measureText(ln.slice(0, m)).width + 6 * S, H * .4 + i * 56 * S - 30 * S, 3 * S, 38 * S); } } });
    T(c, '02:14', W * .3, H * .4 - 90 * S, { fam: MONO, size: 18 * S, w: 500, ls: 4 * S, align: 'left', col: BRAND.grey });
    c.restore();
  }
  vignette(c, .65);
}
function act5(c, t) {
  bg(c, '#000');
  // the Supa Koto award: open on the plaque, then reveal the stage; one slow, smooth push
  if (t < 96.2) { const k = eIOS(seg(t, 89.4, 96.0)); const [bx, by] = breathe(t, 3, 2);
    c.save(); c.globalAlpha = seg(t, 89.2, 90.4) * (1 - seg(t, 95.4, 96.2)); c.translate(bx, by);
    photo(c, SLOTS.img03, k, [.54, .6, 3.0], [.5, .5, 1.1], { tone: ['#2b2420', '#0e0b0a'] }); c.restore(); }
  // graduation night — "moments worth remembering"
  if (t > 95.4 && t < 99.6) { const k = eIOS(seg(t, 95.4, 99.6)); const [bx, by] = breathe(t, 11, 2);
    c.save(); c.globalAlpha = seg(t, 95.4, 96.2) * (1 - seg(t, 98.8, 99.6)); c.translate(bx, by);
    photo(c, SLOTS.img13, k, [.5, .44, 1.04], [.5, .4, 1.16], { tone: ['#2b2420', '#0e0b0a'] }); c.restore(); }
  // the medal, held to the lens — "but I knew I wasn't finished"
  if (t > 98.8) { const k = eIOS(seg(t, 98.8, 102)); const [bx, by] = breathe(t, 12, 2);
    c.save(); c.globalAlpha = seg(t, 98.8, 99.6) * (1 - seg(t, 101.2, 102.0)); c.translate(bx, by);
    photo(c, SLOTS.img14, k, [.55, .5, 1.18], [.52, .46, 1.04], { tone: ['#2b2420', '#0e0b0a'] }); c.restore(); }
  // a single soft light passes once, early — restraint over spectacle
  const s = seg(t, 91.0, 94.0); if (s > 0 && s < 1) { c.save(); c.globalCompositeOperation = 'screen'; const x = lerp(-.3, 1.3, eIOS(s)) * W; const g = c.createLinearGradient(x - 400 * S, 0, x + 400 * S, H); g.addColorStop(0, 'rgba(255,230,200,0)'); g.addColorStop(.5, `rgba(255,236,214,${.16 * Math.sin(s * Math.PI)})`); g.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }
  vignette(c, .7);
}
