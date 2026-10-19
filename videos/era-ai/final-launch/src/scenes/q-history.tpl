<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #q-history { background: #000; }
    #q-history .gw { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #qh-flk { position: absolute; inset: 0; background: #000; opacity: 0; }
    #qh-now { position: absolute; inset: 0; }
    #qh-yr { position: absolute; left: 0; right: 0; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; }
    #qh-yr div { position: absolute; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(300 * var(--p)); letter-spacing: -0.06em; line-height: 1; color: #F7F4EE; opacity: 0;
      text-shadow: 0 calc(10 * var(--p)) calc(60 * var(--p)) rgba(0,0,0,0.7); }
    #qh-yr div.o { color: #FF5A1F; }
    #qh-dim { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 60% at 50% 50%, rgba(0,0,0,0.5), rgba(0,0,0,0.75)); opacity: 0; }
    #qh-type { position: absolute; left: 6cqw; right: 6cqw; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; opacity: 0; }
    #qh-t1 { font-size: calc(104 * var(--p)); }
    #qh-t2 { font-size: calc(250 * var(--p)); line-height: 0.85; }
    @container (aspect-ratio < 0.8) { #qh-yr div { font-size: calc(260 * var(--p)); } #qh-t1 { font-size: calc(92 * var(--p)); } #qh-t2 { font-size: calc(230 * var(--p)); } }
  </style>

  <div id="q-history" data-composition-id="q-history" data-width="1920" data-height="1080">
    <div class="gw" id="qh-gw">
      <div class="gate43" id="qh-gate">
        <video id="qh-v1" class="clip full" src="assets/footage/h0-roundhay.mp4" muted playsinline data-start="0" data-duration="0.8" data-media-start="0.8" data-track-index="0"></video>
        <video id="qh-v2" class="clip full" src="assets/footage/h1-splice.mp4" muted playsinline data-start="0.8" data-duration="0.6" data-media-start="0.6" data-track-index="1"></video>
        <video id="qh-v3" class="clip full" src="assets/footage/h2-reels.mp4" muted playsinline data-start="1.4" data-duration="0.6" data-media-start="0.2" data-track-index="0"></video>
        <div id="qh-flk"></div>
      </div>
    </div>
    <div id="qh-now">
      <video id="qh-v4" class="clip full" src="assets/footage/h3-coder.mp4" muted playsinline data-start="2.0" data-duration="0.4" data-media-start="0.4" data-track-index="2"></video>
      <video id="qh-v5" class="clip full" src="assets/footage/h4-overtime.mp4" muted playsinline data-start="2.4" data-duration="0.8" data-media-start="0.3" data-track-index="3"></video>
    </div>
    <div id="qh-dim"></div>
    <div id="qh-yr"><div>1888</div><div>1970</div><div>1980s</div><div class="o">2026</div></div>
    <div id="qh-type" class="shadow"><div class="disp" id="qh-t1">Editing still takes</div><div class="serif" id="qh-t2">forever.</div></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        flicker(tl, "#qh-flk", 0, 2.0, 0, 0.15, 33);
        weave(tl, "#qh-gw", 0, 2.0, 2.4, 13);
        tl.fromTo("#qh-gate", { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)", duration: 0.3, ease: "power2.out" }, 0);
        tl.set("#qh-gw", { opacity: 0 }, 2.0);
        const ys = qa("#qh-yr div"); [[0.05, 0.75], [0.8, 1.35], [1.4, 1.95], [2.0, 2.38]].forEach(([a, b], k) => {
          tl.fromTo(ys[k], { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.14, ease: "expo.out" }, a); tl.set(ys[k], { opacity: 0 }, b); });
        tl.set("#qh-dim", { opacity: 1 }, 2.4);
        tl.set("#qh-type", { opacity: 1 }, 2.4);
        splitWords("#qh-t1"); rise(tl, "#qh-t1", 2.4, { stagger: 0.05, dur: 0.35 });
        tl.fromTo("#qh-t2", { opacity: 0, scale: 0.86, filter: "blur(" + 10 * P + "px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.45, ease: "power2.out" }, 2.6);
        tl.to(["#qh-type", "#qh-now"], { opacity: 0, duration: 0.15, ease: "power3.in" }, 3.05);
        window.__timelines["q-history"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
