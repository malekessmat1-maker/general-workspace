/* POWER "ONE CRAFT. DONE PROPERLY.": one paused, seek-safe GSAP timeline. Layout is in the DOM (src/build.py);
   every time below comes from the cue sheet (window.CFG.C, src/cues.py), i.e. from the spoken words. */
(function () {
  const F = window.CFG, C = F.C, G = F.G, W = G.W, H = G.H, V = G.V;
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const RAIL = 'power2.inOut', SOFT = 'sine.inOut';
  const pad = (n, l) => String(n).padStart(l, '0');
  const tcs = f => '00:00:' + pad(Math.floor(f / 30), 2) + ':' + pad(f % 30, 2);

  function build() {
    const tl = gsap.timeline({ paused: true, defaults: { ease: SOFT } });
    const D = C.D;

    // ---- film timecode in the header (both sheets)
    const tcA = $('#tcA'), tcB = $('#tcB'), px = { t: 0 }; let last = -1;
    tl.to(px, { t: D, duration: D, ease: 'none', onUpdate: () => { const f = Math.min(Math.round(px.t * 30), Math.round(D * 30) - 1); if (f !== last) { last = f; tcA.textContent = tcB.textContent = tcs(f); } } }, 0);

    // ---- section label (footer in 16:9, under the header rule in 9:16)
    const sec = (k, t, sfx) => { tl.to(`#secs${sfx} .sec:not([data-k="${k}"])`, { opacity: 0, duration: 0.3 }, t); tl.to(`#secs${sfx} .sec[data-k="${k}"]`, { opacity: 1, duration: 0.45 }, t + 0.2); };
    gsap.set('#secsB .sec[data-k="s5"]', { opacity: 1 });
    gsap.set('#secsA .sec[data-k="s1"]', { opacity: 1 });
    sec('s3', C.centre + 0.2, 'A'); sec('s4', C.heroOut + 0.1, 'A'); sec('s5', C.dark + 1.0, 'A');

    // ================= beat 1-2: the index; each "No" strikes one line; only "Video" remains
    const L1 = G.L1, rows = $$('.row'), lr = $$('.lr'), vbig = $('#vbig');
    tl.to(lr, { opacity: 1, duration: 0.5, stagger: 0.07 }, C.list);
    tl.to(rows, { opacity: 1, duration: 0.55, stagger: 0.09 }, C.list + 0.1);
    tl.to(vbig, { opacity: 1, duration: 0.55 }, C.list + 0.1 + 6 * 0.09);
    gsap.set('.strike', { scaleX: 0 });
    C.strike.forEach((t, i) => {
      const r = rows[i];
      tl.to(r.querySelector('.strike'), { scaleX: 1, duration: i < 3 ? 0.30 : 0.2, ease: 'none' }, t);
      tl.to(r.querySelectorAll('.tx,.idx'), { color: '#CDC7BC', duration: 0.5 }, t + 0.16);
      tl.to(r.querySelector('.strike'), { backgroundColor: '#B9B2A6', duration: 0.5 }, t + 0.3);
    });
    // the rest of the sheet leaves; "Video" travels on a straight rail to the centre and scales up
    tl.to(rows, { opacity: 0, duration: 0.5 }, C.centre - 0.05); tl.to(lr, { opacity: 0, duration: 0.5 }, C.centre - 0.05);
    const vw = vbig.offsetWidth, sc = L1.big / L1.fs;
    const vx = G.CX - (vw * sc) / 2 - L1.tx, vy = G.CY - (L1.vy + L1.rh / 2);
    tl.to(vbig, { x: vx, y: vy, scale: sc, duration: 0.95, ease: RAIL }, C.centre);
    // one red hairline under the word: the slit the frame opens from
    const HP = G.HP, vline = $('#vline'), lw = vw * sc, ly = Math.round(G.CY + L1.big * 0.43);
    gsap.set(vline, { left: G.CX - lw / 2, top: ly, width: lw, scaleX: 0 });
    tl.set(vline, { opacity: 1 }, C.centre + 0.5); tl.to(vline, { scaleX: 1, duration: 0.45, ease: 'none' }, C.centre + 0.5);

    // ================= beat 3: the word opens like an aperture into one real frame
    const hp = $('#hplate'), slitT = ly - HP.y, slitB = HP.y + HP.h - ly - 2, slitX = (HP.w - lw) / 2;
    const ins = (t, r, b, l) => `inset(${t}px ${r}px ${b}px ${l}px)`;
    gsap.set(hp, { clipPath: ins(slitT, HP.w / 2, slitB, HP.w / 2) });
    tl.set(hp, { clipPath: ins(slitT, slitX, slitB, slitX) }, C.open);
    tl.to(vline, { opacity: 0, duration: 0.25 }, C.open + 0.05);
    tl.to(hp, { clipPath: ins(slitT, 0, slitB, 0), duration: 0.4, ease: RAIL }, C.open);
    tl.to(hp, { clipPath: ins(0, 0, 0, 0), duration: 0.95, ease: RAIL }, C.open + 0.3);
    tl.to(vbig, { opacity: 0, duration: 0.35 }, C.open + 0.3);
    tl.fromTo('#himg', { scale: 1.0 }, { scale: 1.035, duration: C.heroOut + 0.8 - C.open, ease: 'none' }, C.open);
    tl.to('#hborder', { opacity: 1, duration: 0.5 }, C.open + 1.1);
    tl.to('#hticks', { opacity: 1, duration: 0.5 }, C.open + 1.2);
    tl.to('#hl1', { opacity: 1, duration: 0.5 }, C.open + 1.3); tl.to('#hl2', { opacity: 1, duration: 0.5 }, C.open + 1.45);
    // leaves on the same rail it came in on
    tl.to(['#hborder', '#hticks', '#hl1', '#hl2'], { opacity: 0, duration: 0.3 }, C.heroOut - 0.1);
    tl.to(hp, { clipPath: ins(0, HP.w, 0, 0), duration: 0.75, ease: RAIL }, C.heroOut);

    // ================= beat 4: three plates, one per word
    gsap.set('.plc', { clipPath: 'inset(0% 0% 100% 0%)' });
    C.plates.forEach((t, i) => {
      const p = `#pl${i} `;
      tl.to(p + '.plc', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: RAIL }, t);
      tl.fromTo(p + '.plc img', { scale: 1.06 }, { scale: 1.0, duration: 1.6, ease: 'power2.out' }, t);
      tl.to(p + '.plr', { opacity: 1, duration: 0.4 }, t + 0.35); tl.to(p + '.plab', { opacity: 1, duration: 0.4 }, t + 0.45); tl.to(p + '.pname', { opacity: 1, duration: 0.5 }, t + 0.5);
    });

    // ================= the inspection table slides in (beats 5-7) and out again (beat 8)
    const dark = $('#dark');
    gsap.set(dark, { x: W });
    tl.to(dark, { x: 0, duration: 0.9, ease: RAIL }, C.dark);
    tl.set('#s4', { opacity: 0 }, C.dark + 0.95); tl.set('#s8', { opacity: 1 }, C.dark + 0.95);
    tl.to(dark, { x: -W, duration: 0.9, ease: RAIL }, C.bone);
    const swap = (a, b, t) => {
      tl.to([`#r${a}`, `#i${a}`], { opacity: 0, duration: 0.35 }, t); tl.to(`#t${a}`, { opacity: 0, duration: 0.2 }, t);   // titles hand over without double exposure tl.to(`#i${a}`, { x: -40, duration: 0.35, ease: 'power1.in' }, t);
      tl.fromTo(`#i${b}`, { x: 40 }, { x: 0, duration: 0.6, ease: 'power2.out' }, t + 0.14);   // overlapped: the table is never empty
      tl.to([`#r${b}`, `#i${b}`], { opacity: 1, duration: 0.5 }, t + 0.14); tl.to(`#t${b}`, { opacity: 1, duration: 0.4 }, t + 0.2);
    };

    // ---- beat 5: the cut. the strip runs through the gate and stops with the cut on the hairline
    const I5 = G.I5, strip = $('#strip'), r5a = $('#r5a');
    const xb = I5.cuti * I5.pit - I5.gap / 2, xf = I5.gw / 2 - xb, xs = xf + 3.5 * I5.pit; let lf = -1;
    strip.style.transform = `translate3d(${xs.toFixed(3)}px,0,0)`;
    gsap.set('#cutline', { scaleY: 0 }); gsap.set(['#r5b', '#r5c'], { opacity: 0 });
    tl.to('#cutline', { scaleY: 1, duration: 0.5, ease: 'none' }, C.run - 0.1);
    const sp = { x: xs };
    tl.to(sp, { x: xf, duration: C.stop - C.run, ease: 'power2.out', onUpdate: () => {
      const x = sp.x; strip.style.transform = `translate3d(${x.toFixed(3)}px,0,0)`; const k = Math.max(0, Math.min(I5.n - 1, Math.floor((I5.gw / 2 - x + I5.gap / 2 + 0.01) / I5.pit)));
      if (k !== lf) { lf = k; r5a.textContent = pad(I5.first + k, 4); } } }, C.run);
    tl.set(['#cal0', '#cal1', '#cutlab'], { opacity: 1 }, C.stop);
    tl.set('#r5b', { opacity: 1 }, C.stop + 0.1); tl.set('#r5c', { opacity: 1 }, C.stop + 0.4);

    // ---- beat 6: the caption. each word is set on the frame it is spoken; the hairline joins the voice to the word "word"
    swap(5, 6, C.i6);
    const I6 = G.I6, cap = C.cap;
    gsap.set('#wavewrap', { clipPath: 'inset(0% 100% 0% 0%)' }); gsap.set('#wordline', { opacity: 0 }); gsap.set(['#r6a', '#r6b', '#r6c'], { opacity: 0 });
    tl.to('#wavewrap', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.0, ease: 'none' }, C.i6 + 0.45);
    tl.set('#c60', { opacity: 1 }, cap[0][1]); tl.set('#c61', { opacity: 1 }, cap[1][1]);
    tl.set('#cap6a span', { opacity: 0 }, cap[2][1]);
    [2, 3, 4].forEach(i => { tl.set('#c6' + i, { opacity: 1 }, cap[i][1]); tl.set('#w6' + i, { opacity: 1 }, cap[i][1]); });
    tl.set('#ph6', { opacity: 0.9 }, I6.t0); tl.fromTo('#ph6', { x: 0 }, { x: I6.tw, duration: I6.t1 - I6.t0, ease: 'none' }, I6.t0); tl.to('#ph6', { opacity: 0, duration: 0.3 }, I6.t1);
    tl.set('#wordline', { opacity: 1 }, C.word); tl.set(['#r6a', '#r6b'], { opacity: 1 }, C.word); tl.set('#r6c', { opacity: 1 }, C.word + 0.3);

    // ---- beat 7: the colour. three samples from each shot; on "matched" the swatches close up, edge to edge
    swap(6, 7, C.i7);
    const I7 = G.I7, gapx = V ? 18 : 16, dy = V ? 12 : 14;
    gsap.set('.swb', { x: gapx, y: dy }); gsap.set('#skinline', { opacity: 0 }); gsap.set('#r7c', { opacity: 0 });
    tl.to('#scA', { opacity: 1, duration: 0.6 }, C.i7 + 0.5); tl.to('#skinline', { opacity: 1, duration: 0.4 }, C.i7 + 0.7);
    for (let i = 0; i < 3; i++) {
      const t = C.i7 + 0.55 + i * 0.26;
      tl.to('.mk' + i, { opacity: 1, duration: 0.25 }, t);
      tl.to(`#swg${i} .swa`, { opacity: 1, duration: 0.3 }, t + 0.05); tl.to(`#swg${i} .swb`, { opacity: 1, duration: 0.3 }, t + 0.16); tl.to(`#swg${i} .swl`, { opacity: 1, duration: 0.3 }, t + 0.1);
      tl.to(`#swg${i} .swb`, { x: 0, y: 0, duration: 0.5, ease: RAIL }, C.match + i * 0.09);
    }
    tl.to('#scB', { opacity: 1, duration: 0.5 }, C.match);
    tl.set('#r7c', { opacity: 1 }, C.match + 0.5);

    // ================= beat 8: the export. the checklist ticks through; the seal presses on "checked"
    C.ticks.forEach((t, i) => { tl.to('#ctk' + i, { strokeDashoffset: 0, duration: 0.22, ease: 'none' }, t); tl.to('#ckv' + i, { opacity: 1, duration: 0.25 }, t + 0.05); });
    tl.fromTo('#seal', { scale: 1.09, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.24, ease: 'power3.out' }, C.seal);
    tl.to(['#s8', '#furnA'], { opacity: 0, duration: 0.65 }, C.listOut);

    // ================= beat 9: the sentence alone. one slow push; then stillness
    tl.set('#s9', { opacity: 1 }, C.listOut + 0.6);
    tl.to('#sentA', { opacity: 1, duration: 0.55 }, C.one); tl.to('#sentB', { opacity: 1, duration: 0.55 }, C.done);
    tl.fromTo('#s9', { scale: 1 }, { scale: 1.045, duration: C.sentOut + 0.7 - (C.one - 0.1), ease: 'none' }, C.one - 0.1);
    tl.to('#s9', { opacity: 0, duration: 0.7 }, C.sentOut);

    // ================= beat 10-11: the mark, registered like a print proof; then the address
    const M = G.M;
    tl.to('#marks', { opacity: 1, duration: 0.8 }, C.logo - 0.25);
    tl.fromTo('#lock', { opacity: 0 }, { opacity: 1, duration: 0.8 }, C.logo);
    tl.to('#lock', { y: -M.up, duration: 0.95, ease: RAIL }, C.addr - 0.45);
    tl.to('#addr1', { opacity: 1, duration: 0.6 }, C.addr + 0.1); tl.to('#addr2', { opacity: 1, duration: 0.6 }, C.addr + 0.38);
    return tl;
  }

  const imgs = Array.from(document.images);
  Promise.all(imgs.map(im => im.complete && im.naturalWidth ? 0 : new Promise(r => { im.addEventListener('load', r); im.addEventListener('error', r); }))
    .concat(['500 60px "Cormorant Garamond"', '600 60px "Cormorant Garamond"', '400 20px "IBM Plex Mono"', '500 20px "IBM Plex Mono"'].map(f => document.fonts.load(f))))
    .then(() => document.fonts.ready).then(() => { const tl = build(); window.__timelines = window.__timelines || {}; window.__timelines['main'] = tl; });
})();
