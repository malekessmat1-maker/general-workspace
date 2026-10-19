<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #h5-forever { background: #000; }
    #h5-push { position: absolute; inset: 0; transform-origin: 50% 45%; }
    #h5-shade { position: absolute; inset: 0; background: #000; opacity: 0; }
    #h5-plate { position: absolute; inset: 0; background: radial-gradient(ellipse 60% 34% at 50% 52%, rgba(0,0,0,0.62), rgba(0,0,0,0) 100%); opacity: 0; }
    #h5-dim { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 75% at 50% 45%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.72) 100%); }
    #h5-tc { right: calc(56 * var(--p)); top: calc(48 * var(--p)); font-size: calc(22 * var(--p)); color: rgba(243,240,232,0.9); }
    #h5-tc span { display: none; }
    #h5-tc b { color: #FF5A1F; font-weight: 500; }
    #h5-type { position: absolute; left: 6cqw; right: 6cqw; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    #h5-t1 { font-size: calc(64 * var(--p)); color: rgba(247,244,238,0.9); margin-bottom: calc(14 * var(--p)); }
    #h5-t2 { font-size: calc(104 * var(--p)); }
    #h5-t3 { font-size: calc(250 * var(--p)); line-height: 0.85; margin-top: calc(6 * var(--p)); }
    @container (aspect-ratio < 0.8) { #h5-t2 { font-size: calc(92 * var(--p)); } #h5-t3 { font-size: calc(230 * var(--p)); } #h5-tc { top: calc(200 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #h5-t2 { font-size: calc(86 * var(--p)); } #h5-t3 { font-size: calc(200 * var(--p)); } }
  </style>

  <div id="h5-forever" data-composition-id="h5-forever" data-width="1920" data-height="1080">
    <div id="h5-push">
      <video id="h5-v1" class="clip full" src="assets/footage/h4-woman.mp4" muted playsinline data-start="0" data-duration="1.0" data-media-start="0.1" data-track-index="0"></video>
      <video id="h5-v2" class="clip full" src="assets/footage/h4-clock.mp4" muted playsinline data-start="1.0" data-duration="0.75" data-media-start="0.2" data-track-index="1"></video>
      <video id="h5-v3" class="clip full" src="assets/footage/h4-overtime.mp4" muted playsinline data-start="1.75" data-duration="1.0" data-media-start="0.1" data-track-index="0"></video>
      <video id="h5-v4" class="clip full" src="assets/footage/h4-hourglass.mp4" muted playsinline data-start="2.75" data-duration="0.65" data-media-start="0.2" data-track-index="1"></video>
    </div>
    <div id="h5-dim"></div><div id="h5-shade"></div><div id="h5-plate"></div>
    <div class="tag" id="h5-tc"></div>
    <div id="h5-type" class="shadow">
      <div class="disp" id="h5-t1">130 years later,</div>
      <div class="disp" id="h5-t2">editing still takes</div>
      <div class="serif" id="h5-t3">forever.</div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        tl.fromTo("#h5-push", { scale: 1.0 }, { scale: 1.12, duration: 3.4, ease: "none" }, 0);
        // hours racing past on a timecode
        const tc = q("#h5-tc");
        for (let k = 0; k < 82; k++) { const s = document.createElement("span"); const m = 2 * 60 + 47 + k * 7; s.innerHTML = "SESSION <b>" + String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") + "</b> · DAY 3"; tc.appendChild(s);
          const t = k / 24; tl.set(s, { display: "inline" }, t); tl.set(s, { display: "none" }, t + 1 / 24); }
        tl.set("#h5-shade", { opacity: 0.64 }, 1.0); tl.set("#h5-shade", { opacity: 0.12 }, 1.75);
        tl.fromTo("#h5-plate", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.2); tl.to("#h5-plate", { opacity: 0, duration: 0.25 }, 3.12);
        splitWords("#h5-t1"); splitWords("#h5-t2");
        rise(tl, "#h5-t1", 0.2, { stagger: 0.07 });
        rise(tl, "#h5-t2", 0.85, { stagger: 0.07 });
        tl.fromTo("#h5-t3", { opacity: 0, scale: 0.86, filter: "blur(" + 12 * P + "px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 1.2, ease: "power2.out" }, 1.4);
        tl.to("#h5-t3", { scale: 1.08, duration: 1.0, ease: "none" }, 2.6);
        // the suck into silence
        tl.to("#h5-type", { opacity: 0, scale: 0.9, filter: "blur(" + 10 * P + "px)", duration: 0.28, ease: "power3.in" }, 3.12);
        tl.to("#h5-push", { opacity: 0, duration: 0.3, ease: "power3.in" }, 3.12);
        tl.to("#h5-tc", { opacity: 0, duration: 0.2 }, 3.15);
        window.__timelines["h5-forever"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
