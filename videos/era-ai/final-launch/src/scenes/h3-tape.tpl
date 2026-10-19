<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #h3-tape { background: #000; }
    #h3-tape .gw { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #h3-tape #h3-scan { position: absolute; inset: 0; background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.0) 0 calc(2 * var(--p)), rgba(0,0,0,0.28) calc(2 * var(--p)) calc(4 * var(--p))); mix-blend-mode: multiply; }
    #h3-tape #h3-crt { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 78% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.65) 100%); }
    #h3-tape #h3-band { position: absolute; left: 0; right: 0; height: 9%; top: 0; background: linear-gradient(to bottom, rgba(255,255,255,0), rgba(230,240,255,0.32) 40%, rgba(255,255,255,0.12) 60%, rgba(255,255,255,0)); filter: blur(calc(2 * var(--p))); mix-blend-mode: screen; }
    #h3-tape .osd { position: absolute; font-family: "JetBrains Mono", monospace; font-weight: 700; color: #F2F6EA; text-shadow: calc(2 * var(--p)) calc(2 * var(--p)) 0 rgba(0,0,0,0.85); letter-spacing: 0.06em; white-space: nowrap; }
    #h3-play { left: calc(30 * var(--p)); top: calc(24 * var(--p)); font-size: calc(34 * var(--p)); }
    #h3-rew { left: calc(30 * var(--p)); top: calc(24 * var(--p)); font-size: calc(34 * var(--p)); opacity: 0; }
    #h3-tc { right: calc(30 * var(--p)); top: calc(24 * var(--p)); font-size: calc(30 * var(--p)); }
    #h3-tc span { display: none; }
    #h3-yr { left: calc(30 * var(--p)); bottom: calc(22 * var(--p)); font-size: calc(22 * var(--p)); }
    #h3-yr b { color: #FF7A45; }
    #h3-type { position: absolute; left: 6cqw; right: 6cqw; bottom: 9.5cqh; text-align: center; }
    #h3-type .disp { font-size: calc(92 * var(--p)); }
    #h3-type .serif { font-size: calc(150 * var(--p)); line-height: 0.7; opacity: 0; display: inline-block; }
    #h3-off { position: absolute; left: 0; right: 0; top: 50%; height: calc(4 * var(--p)); margin-top: calc(-2 * var(--p)); background: #EAF2FF; box-shadow: 0 0 calc(30 * var(--p)) #9FC2FF; opacity: 0; }
    @container (aspect-ratio < 0.8) { #h3-type { top: 57cqh; bottom: auto; } #h3-type .disp { font-size: calc(80 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #h3-type .disp { font-size: calc(74 * var(--p)); } #h3-type .serif { font-size: calc(124 * var(--p)); } #h3-type { bottom: 8cqh; } }
  </style>

  <div id="h3-tape" data-composition-id="h3-tape" data-width="1920" data-height="1080">
    <div class="gw" id="h3-gw">
      <div class="gate43" id="h3-gate">
        <video id="h3-v1" class="clip full" src="assets/footage/h2-reels.mp4" muted playsinline data-start="0" data-duration="1.0" data-media-start="0" data-track-index="0"></video>
        <video id="h3-v2" class="clip full" src="assets/footage/h2-camera.mp4" muted playsinline data-start="1.0" data-duration="0.75" data-media-start="0.1" data-track-index="1"></video>
        <video id="h3-v3" class="clip full" src="assets/footage/h2-studio.mp4" muted playsinline data-start="1.75" data-duration="1.0" data-media-start="0.1" data-track-index="0"></video>
        <video id="h3-v4" class="clip full" src="assets/footage/h2-reels.mp4" muted playsinline data-start="2.75" data-duration="0.75" data-media-start="0.6" data-playback-rate="2" data-track-index="1"></video>
        <div id="h3-scan"></div>
        <div id="h3-band"></div>
        <div id="h3-crt"></div>
        <div class="osd" id="h3-play">PLAY ▶</div>
        <div class="osd" id="h3-rew">◀◀ REW</div>
        <div class="osd" id="h3-tc"></div>
        <div class="osd" id="h3-yr">TAPE · <b>1980s</b></div>
      </div>
    </div>
    <div id="h3-off"></div>
    <div class="scrim-b" id="h3-scrim"></div>
    <div id="h3-type" class="shadow"><div id="h3-t"><span class="disp">Then we learned to cut </span><span class="serif">faster.</span></div></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // tape deck engages: picture rolls in from a vertical hold slip
        tl.fromTo("#h3-gate", { y: -120 * P, filter: "brightness(1.6) saturate(0.4)" }, { y: 0, filter: "brightness(1) saturate(1)", duration: 0.3, ease: "power3.out" }, 0);
        // tracking band drifts down the picture
        tl.fromTo("#h3-band", { yPercent: -110 }, { yPercent: 1150, duration: 1.6, ease: "none" }, 0.2);
        tl.fromTo("#h3-band", { yPercent: -110 }, { yPercent: 1150, duration: 0.5, ease: "none", immediateRender: false }, 2.75);
        // VCR counter, ticking (one span per frame-ish)
        const tc = q("#h3-tc"); const steps = [];
        for (let k = 0; k <= 84; k++) { const f = 22 * 3600 * 25 + 14 * 60 * 25 + k * 1; const s = document.createElement("span"); const sec = Math.floor(f / 25), fr = f % 25;
          s.textContent = "0:" + String(Math.floor(sec / 60) % 60).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0") + ":" + String(fr).padStart(2, "0"); tc.appendChild(s); steps.push(s); }
        steps.forEach((s, k) => { const t = k / 24; if (t < 3.5) { tl.set(s, { display: "inline" }, t); tl.set(s, { display: "none" }, t + 1 / 24); } });
        // REW on the last shot
        tl.set("#h3-play", { opacity: 0 }, 2.75); tl.set("#h3-rew", { opacity: 1 }, 2.75);
        flicker(tl, "#h3-rew", 2.75, 3.2, 0.4, 1, 11);
        tl.fromTo("#h3-scrim", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.2);
        splitWords("#h3-t .disp");
        rise(tl, "#h3-t", 0.3, { stagger: 0.06 });
        tl.fromTo("#h3-t .serif", { opacity: 0, x: -60 * P, skewX: -18 }, { opacity: 1, x: 0, skewX: 0, duration: 0.3, ease: "expo.out", immediateRender: false }, 1.0);
        tl.to(["#h3-type", "#h3-scrim"], { opacity: 0, duration: 0.2 }, 2.95);
        // STOP: the tube collapses to a line that will open into the digital timeline
        tl.to("#h3-gw", { scaleY: 0.004, scaleX: 1.05, duration: 0.18, ease: "power3.in" }, 3.3);
        tl.set("#h3-off", { opacity: 1 }, 3.46);
        window.__timelines["h3-tape"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
