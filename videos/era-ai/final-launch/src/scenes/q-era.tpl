<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #q-era { background: #0A0908; }
    #qe-a, #qe-b, #qe-c { position: absolute; inset: 0; opacity: 0; }
    .qe-edit { position: absolute; inset: 0; clip-path: inset(0 100% 0 0); }
    .qe-ln { top: 0; bottom: 0; left: 0; width: calc(6 * var(--p)); margin-left: calc(-3 * var(--p)); opacity: 0; }
    #qe-bt, #qe-bb { position: absolute; left: 0; right: 0; height: 0; background: #000; }
    #qe-bt { top: 0; } #qe-bb { bottom: 0; }
    #qe-title { position: absolute; left: 0; right: 0; top: 23%; display: flex; justify-content: center; }
    #qe-title div { font-family: "Bricolage Grotesque", sans-serif; font-weight: 600; font-size: calc(86 * var(--p)); letter-spacing: 0.42em; margin-right: -0.42em; color: #F7F4EE; text-shadow: 0 calc(6 * var(--p)) calc(40 * var(--p)) rgba(0,0,0,0.6); white-space: nowrap; opacity: 0; }
    #qe-c .grid { position: absolute; inset: 0; background: #0E0D0B; }
    #qe-cm { position: absolute; inset: 0; }
    #qe-ui { position: absolute; opacity: 0; }
    #qe-ui .cap { position: absolute; left: 0; right: 0; top: 54%; display: flex; flex-direction: column; align-items: center; gap: calc(6 * var(--p)); }
    #qe-ui .cw { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(54 * var(--p)); line-height: 1; letter-spacing: -0.03em; color: #fff; text-transform: uppercase; text-shadow: 0 calc(4 * var(--p)) 0 rgba(0,0,0,0.55), 0 0 calc(18 * var(--p)) rgba(0,0,0,0.75), 0 0 calc(4 * var(--p)) rgba(0,0,0,0.6); opacity: 0; }
    #qe-ui .cw.hl { color: #12110F; background: #FF5A1F; padding: calc(2 * var(--p)) calc(12 * var(--p)) calc(6 * var(--p)); border-radius: calc(10 * var(--p)); text-shadow: none; }
    .qe-tag { position: absolute; opacity: 0; }
    @container (aspect-ratio < 1.2) { #qe-title div { font-size: calc(64 * var(--p)); } }
  </style>

  <div id="q-era" data-composition-id="q-era" data-width="1920" data-height="1080">
    <!-- A: captions (real ERA output) -->
    <div id="qe-a">
      <img class="cardbg" src="assets/img/bg-e1-looks.jpg" alt="" />
      <div class="card" id="qe-acard">
        <video id="qe-a1" class="clip full" src="assets/footage/e1-raw.mp4" muted playsinline data-start="0" data-duration="0.85" data-media-start="1.0" data-track-index="0"></video>
        <div class="qe-edit" id="qe-ae"><video id="qe-a2" class="clip full" src="assets/footage/e1-looks.mp4" muted playsinline data-start="0.5" data-duration="1.3" data-media-start="1.75" data-track-index="1"></video></div>
        <div class="line-o qe-ln" id="qe-aln"></div>
      </div>
      <div class="tagl oncard shadow qe-tag" id="qe-at"><span class="disp">Captions people </span><span class="serif">actually read.</span></div>
    </div>
    <!-- B: make it cinematic -->
    <div id="qe-b">
      <video id="qe-b1" class="clip full" src="assets/footage/e2-moto-raw.mp4" muted playsinline data-start="1.8" data-duration="0.85" data-media-start="0.6" data-track-index="2"></video>
      <div class="qe-edit" id="qe-be"><video id="qe-b2" class="clip full" src="assets/footage/e2-moto-cine.mp4" muted playsinline data-start="2.3" data-duration="1.3" data-media-start="1.1" data-track-index="3"></video></div>
      <div class="line-o qe-ln" id="qe-bln"></div>
      <div id="qe-title"><div>THE LONG WAY</div></div>
      <div id="qe-bt"></div><div id="qe-bb"></div>
    </div>
    <!-- C: for TikTok -->
    <div id="qe-c">
      <div class="grid"></div>
      <div id="qe-cm"><video id="qe-c1" class="clip full" src="assets/footage/e4-cook.mp4" muted playsinline data-start="3.6" data-duration="1.9" data-media-start="0.6" data-track-index="4"></video></div>
      <div id="qe-ui"><div class="cap"><div class="cw" id="qe-w1">3-minute</div><div class="cw" id="qe-w2">stir fry</div><div class="cw hl" id="qe-w3">that slaps</div></div></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        const wipe = (edit, ln, at, w) => { tl.fromTo(edit, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.3, ease: "power3.inOut" }, at);
          tl.set(ln, { opacity: 1 }, at); tl.fromTo(ln, { x: 0 }, { x: w, duration: 0.3, ease: "power3.inOut" }, at); tl.to(ln, { opacity: 0, duration: 0.08 }, at + 0.3); };
        // A 0-1.8 (enter 0.55)
        tl.set("#qe-a", { opacity: 1 }, 0); tl.set("#qe-a", { opacity: 0 }, 1.8);
        wipe("#qe-ae", "#qe-aln", 0.55, q("#qe-acard").clientWidth);
        tl.fromTo("#qe-at", { opacity: 0, y: 20 * P }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, 0.75);
        // B 1.8-3.6 (enter 2.45)
        tl.set("#qe-b", { opacity: 1 }, 1.8); tl.set("#qe-b", { opacity: 0 }, 3.6);
        wipe("#qe-be", "#qe-bln", 2.45, W);
        const ar = WIDE ? 2.39 : SQ ? 1.85 : 0.8; const bar = Math.max(0, (H - W / ar) / 2);
        tl.fromTo(["#qe-bt", "#qe-bb"], { height: 0 }, { height: bar, duration: 0.4, ease: "expo.inOut" }, 2.55);
        tl.fromTo("#qe-title div", { opacity: 0, scaleX: 1.3 }, { opacity: 1, scaleX: 1, duration: 0.6, ease: "power3.out" }, 2.75);
        // C 3.6-5.5 (enter 4.25): 16:9 -> 9:16 phone
        tl.set("#qe-c", { opacity: 1 }, 3.6);
        const hh = VERT ? H * 0.5 : SQ ? H * 0.66 : H * 0.74, ww = hh * 9 / 16, pc = [(W - ww) / 2, VERT ? H * 0.17 : SQ ? H * 0.12 : (H - hh) / 2 - 40 * P, ww, hh];
        const ins = (r, rad) => `inset(${r[1]}px ${W - r[0] - r[2]}px ${H - r[1] - r[3]}px ${r[0]}px round ${rad}px)`;
        const ui = q("#qe-ui"); ui.style.left = pc[0] + "px"; ui.style.top = pc[1] + "px"; ui.style.width = pc[2] + "px"; ui.style.height = pc[3] + "px";
        tl.fromTo("#qe-cm", { clipPath: ins([0, 0, W, H], 0) }, { clipPath: ins(pc, 36 * P), duration: 0.45, ease: "expo.inOut" }, 4.25);
        tl.set(ui, { opacity: 1 }, 4.6);
        [["#qe-w1", 4.62], ["#qe-w2", 4.76], ["#qe-w3", 4.9]].forEach(([id, t]) => tl.fromTo(id, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.18, ease: "back.out(3)" }, t));
        tl.to("#q-era", { x: -0.12 * W, filter: "blur(" + 14 * P + "px)", duration: 0.16, ease: "power3.in" }, 5.34);
        window.__timelines["q-era"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
