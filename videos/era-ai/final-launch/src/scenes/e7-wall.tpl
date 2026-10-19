<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e7-wall { background: radial-gradient(ellipse 70% 70% at 50% 50%, #1a1512, #070605 75%); }
    #e7-stage { position: absolute; inset: 0; perspective: calc(1700 * var(--p)); perspective-origin: 50% 45%; }
    #e7-g { position: absolute; left: 50%; top: 50%; width: calc(2944 * var(--p)); height: calc(972 * var(--p)); margin-left: calc(-1472 * var(--p)); margin-top: calc(-486 * var(--p));
      display: grid; grid-template-columns: repeat(7, calc(400 * var(--p))); grid-template-rows: repeat(4, calc(225 * var(--p))); gap: calc(24 * var(--p)); transform-style: preserve-3d; }
    #e7-g .c { position: relative; border-radius: calc(16 * var(--p)); overflow: hidden; background: #111; box-shadow: 0 calc(18 * var(--p)) calc(40 * var(--p)) rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.1); }
    #e7-g .c.tall { grid-row: span 2; }
    #e7-g .c img, #e7-g .c video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    #e7-g .c .l { position: absolute; left: calc(12 * var(--p)); bottom: calc(12 * var(--p)); height: calc(30 * var(--p)); padding: 0 calc(12 * var(--p)); border-radius: 999px; display: flex; align-items: center; gap: calc(7 * var(--p));
      background: rgba(10,9,8,0.8); font-family: "JetBrains Mono", monospace; font-size: calc(13 * var(--p)); letter-spacing: 0.12em; color: #F3F0E8; }
    #e7-g .c .l i { display: block; width: calc(8 * var(--p)); height: calc(8 * var(--p)); border-radius: 50%; background: #FF5A1F; }
    #e7-vig { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 65% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.7) 100%); }
    #e7-stats { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #e7-stats .s { opacity: 0; position: absolute; display: flex; flex-direction: column; align-items: center; padding: calc(30 * var(--p)) calc(70 * var(--p)) calc(40 * var(--p)); border-radius: calc(30 * var(--p)); background: rgba(10,9,8,0.82); box-shadow: 0 calc(30 * var(--p)) calc(90 * var(--p)) rgba(0,0,0,0.6); text-align: center; }
    #e7-stats .n { font-family: "Instrument Serif", serif; font-style: italic; font-size: calc(250 * var(--p)); line-height: 0.85; color: #FF5A1F; }
    #e7-stats .t { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(84 * var(--p)); letter-spacing: -0.04em; line-height: 1; color: #F7F4EE; white-space: nowrap; }
    #e7-stats .t em { font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; color: #FF5A1F; letter-spacing: -0.01em; }
    @container (aspect-ratio < 0.8) { #e7-stats .t { font-size: calc(76 * var(--p)); } #e7-stats .s4 .t { white-space: normal; } }
  </style>

  <div id="e7-wall" data-composition-id="e7-wall" data-width="1920" data-height="1080">
    <div id="e7-stage"><div id="e7-g">
      <div class="c"><img src="assets/img/ui-hero.jpg" alt="" /></div>
      <div class="c"><video id="e7-v1" class="clip" src="assets/footage/w-surf.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="0"></video><div class="l"><i></i>CINEMATIC</div></div>
      <div class="c"><img src="assets/img/p-tokyo.jpg" alt="" /></div>
      <div class="c tall"><video id="e7-v2" class="clip" src="assets/footage/e4-tiktok.mp4" muted playsinline data-start="0" data-duration="2.6" data-media-start="0" data-track-index="1"></video><div class="l"><i></i>9:16</div></div>
      <div class="c"><video id="e7-v3" class="clip" src="assets/footage/w-dancer.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="2"></video></div>
      <div class="c"><img src="assets/img/ui-section-02.jpg" alt="" /></div>
      <div class="c"><video id="e7-v4" class="clip" src="assets/footage/e1-neon.mp4" muted playsinline data-start="0" data-duration="3.4" data-media-start="0" data-track-index="3"></video><div class="l"><i></i>NEON CAPTIONS</div></div>
      <div class="c"><img src="assets/img/p-road.jpg" alt="" /></div>
      <div class="c"><video id="e7-v5" class="clip" src="assets/footage/e2-moto-cine.mp4" muted playsinline data-start="0" data-duration="2.0" data-media-start="1.5" data-track-index="4"></video></div>
      <div class="c"><img src="assets/img/p-stage.jpg" alt="" /></div>
      <div class="c"><video id="e7-v6" class="clip" src="assets/footage/w-fireworks.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="5"></video></div>
      <div class="c"><img src="assets/img/ui-section-08.jpg" alt="" /></div>
      <div class="c"><video id="e7-v7" class="clip" src="assets/footage/e3-skate-edit.mp4" muted playsinline data-start="0" data-duration="2.3" data-media-start="0" data-track-index="6"></video><div class="l"><i></i>SPEED RAMP</div></div>
      <div class="c"><img src="assets/img/p-chef.jpg" alt="" /></div>
      <div class="c"><video id="e7-v8" class="clip" src="assets/footage/e1-mono.mp4" muted playsinline data-start="0" data-duration="3.0" data-media-start="0" data-track-index="7"></video><div class="l"><i></i>MONO CAPTIONS</div></div>
      <div class="c"><img src="assets/img/p-cabins.jpg" alt="" /></div>
      <div class="c"><video id="e7-v9" class="clip" src="assets/footage/w-crossing.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="8"></video></div>
      <div class="c"><img src="assets/img/ui-section-06.jpg" alt="" /></div>
      <div class="c"><video id="e7-v10" class="clip" src="assets/footage/e5-dj-ember.mp4" muted playsinline data-start="0" data-duration="3.0" data-media-start="0.5" data-track-index="9"></video><div class="l"><i></i>STYLE DNA</div></div>
      <div class="c"><img src="assets/img/p-plane.jpg" alt="" /></div>
      <div class="c"><video id="e7-v11" class="clip" src="assets/footage/w-dunk.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="10"></video></div>
      <div class="c"><img src="assets/img/p-breaker.jpg" alt="" /></div>
      <div class="c"><video id="e7-v12" class="clip" src="assets/footage/e1-looks.mp4" muted playsinline data-start="0" data-duration="1.3" data-media-start="2.0" data-track-index="11"></video><div class="l"><i></i>HIGH ENERGY</div></div>
      <div class="c"><img src="assets/img/p-stars.jpg" alt="" /></div>
      <div class="c"><video id="e7-v13" class="clip" src="assets/footage/w-couple.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="12"></video></div>
      <div class="c"><img src="assets/img/rh-2.0.jpg" alt="" /><div class="l"><i></i>1888</div></div>
    </div></div>
    <div id="e7-vig"></div>
    <div id="e7-stats" data-layout-allow-overlap>
      <div class="s s1"><div class="n">16</div><div class="t">editing looks</div></div>
      <div class="s s2"><div class="n">13</div><div class="t">caption templates</div></div>
      <div class="s s3"><div class="n">208</div><div class="t">motion styles</div></div>
      <div class="s s4"><div class="t">16:9 · 9:16 · 1:1. <em>One edit.</em></div></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        const base = VERT ? 1.55 : SQ ? 1.15 : 1.0;
        tl.fromTo("#e7-g", { rotationX: 16, rotationY: -26, rotationZ: 5, z: -200 * P, x: 420 * P * base, scale: 1.5 * base, filter: "blur(" + 10 * P + "px)" },
          { rotationX: 14, rotationY: -22, rotationZ: 4, z: -260 * P, x: 120 * P * base, scale: 1.05 * base, filter: "blur(0px)", duration: 0.5, ease: "expo.out" }, 0);
        tl.to("#e7-g", { x: -560 * P * base, rotationY: -16, duration: 2.5, ease: "none" }, 0.5);
        // stats punch in on the beat (42.0 / 42.5 / 43.0 / 43.5)
        [[".s1", 0.5, 0.98], [".s2", 1.0, 1.48], [".s3", 1.5, 1.98], [".s4", 2.0, 2.95]].forEach(([c, a, b]) => {
          tl.fromTo("#e7-stats " + c, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.18, ease: "expo.out" }, a);
          tl.to("#e7-stats " + c, { opacity: 0, scale: 0.94, duration: 0.08, ease: "power2.in" }, b);
        });
        // rush into the wall
        tl.to("#e7-g", { scale: 3.2 * base, z: 400 * P, x: 0, rotationY: 0, rotationX: 0, rotationZ: 0, filter: "blur(" + 14 * P + "px)", duration: 0.5, ease: "power3.in" }, 3.0);
        tl.to("#e7-vig", { opacity: 0, duration: 0.3 }, 3.1);
        window.__timelines["e7-wall"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
