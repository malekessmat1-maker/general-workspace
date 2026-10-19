<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #h2-film { background: #000; }
    #h2-film .gw { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #h2-film #h2-vig { position: absolute; inset: 0; background: radial-gradient(ellipse 74% 72% at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.7) 100%); }
    #h2-film #h2-flk { position: absolute; inset: 0; background: #000; opacity: 0; }
    #h2-film #h2-flash { position: absolute; inset: 0; background: #FFF6E8; opacity: 0; }
    #h2-film .yr { position: absolute; left: calc(26 * var(--p)); top: calc(24 * var(--p)); font-size: calc(22 * var(--p)); color: #FBF6EC; background: rgba(8,7,6,0.72); padding: calc(6 * var(--p)) calc(12 * var(--p)); border-radius: calc(6 * var(--p)); opacity: 0; }
    #h2-film .yr b { color: #FF5A1F; font-weight: 500; }
    #h2-type { position: absolute; left: 6cqw; right: 6cqw; bottom: 9.5cqh; text-align: center; }
    #h2-type .disp { font-size: calc(92 * var(--p)); }
    #h2-type .serif { font-size: calc(150 * var(--p)); line-height: 0.7; opacity: 0; display: inline-block; }
    @container (aspect-ratio < 0.8) { #h2-type { top: 57cqh; bottom: auto; } #h2-type .disp { font-size: calc(88 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #h2-type .disp { font-size: calc(80 * var(--p)); } #h2-type .serif { font-size: calc(130 * var(--p)); } #h2-type { bottom: 8cqh; } }
  </style>

  <div id="h2-film" data-composition-id="h2-film" data-width="1920" data-height="1080">
    <div class="gw" id="h2-gw">
      <div class="gate43" id="h2-gate">
        <video id="h2-v1" class="clip full" src="assets/footage/h1-strip.mp4" muted playsinline data-start="0" data-duration="0.62" data-media-start="0.1" data-track-index="0"></video>
        <video id="h2-v2" class="clip full" src="assets/footage/h1-moviola.mp4" muted playsinline data-start="0.62" data-duration="0.63" data-media-start="0.2" data-track-index="1"></video>
        <video id="h2-v3" class="clip full" src="assets/footage/h1-sync.mp4" muted playsinline data-start="1.25" data-duration="0.5" data-media-start="0.1" data-track-index="0"></video>
        <video id="h2-v4" class="clip full" src="assets/footage/h1-reel.mp4" muted playsinline data-start="1.75" data-duration="0.5" data-media-start="0.2" data-track-index="1"></video>
        <video id="h2-v5" class="clip full" src="assets/footage/h1-splice.mp4" muted playsinline data-start="2.25" data-duration="1.0" data-media-start="0.3" data-track-index="0"></video>
        <video id="h2-v6" class="clip full" src="assets/footage/h1-spin.mp4" muted playsinline data-start="3.25" data-duration="0.75" data-media-start="0.2" data-playback-rate="1.6" data-track-index="1"></video>
        <div id="h2-vig"></div>
        <div id="h2-flk"></div>
        <div id="h2-flash"></div>
        <div class="yr mono" id="h2-y1">16MM · <b>1948</b></div>
        <div class="yr mono" id="h2-y2">16MM · <b>1954</b></div>
        <div class="yr mono" id="h2-y3">16MM · <b>1970</b></div>
        <div class="yr mono" id="h2-y4">16MM · <b>1961</b></div>
      </div>
    </div>
    <div class="scrim-b" id="h2-scrim"></div>
    <div id="h2-type" class="shadow"><div id="h2-t"><span class="disp">Then we learned to </span><span class="serif">cut.</span></div></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        flicker(tl, "#h2-flk", 0, 4.0, 0, 0.13, 54);
        weave(tl, "#h2-gw", 0, 3.85, 2.4, 9);
        // the year of each source film, on its cut
        [["#h2-y1", 0, 0.62], ["#h2-y2", 0.62, 1.75], ["#h2-y1", 1.75, 2.25], ["#h2-y3", 2.25, 3.25], ["#h2-y4", 3.25, 4.0]].forEach(([id, a, b]) => { tl.set(id, { opacity: 1 }, a); tl.set(id, { opacity: 0 }, b - 0.001); });
        // the splice: blade comes down on the beat (sound 5.85 global = 2.85 local)
        tl.fromTo("#h2-flash", { opacity: 0.55 }, { opacity: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, 2.85);
        tl.fromTo("#h2-gate", { scale: 1.035 }, { scale: 1, duration: 0.25, ease: "power3.out", immediateRender: false }, 2.85);
        tl.fromTo("#h2-scrim", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.2);
        splitWords("#h2-t .disp");
        rise(tl, "#h2-t", 0.3, { stagger: 0.07 });
        // "cut." lands hard on the cut to the synchroniser
        tl.fromTo("#h2-t .serif", { opacity: 0, scale: 1.6, y: 0 }, { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "expo.out", immediateRender: false }, 1.25);
        tl.to(["#h2-type", "#h2-scrim"], { opacity: 0, duration: 0.22, ease: "power2.in" }, 3.12);
        // reel spin whips into the next era
        tl.to("#h2-gate", { rotation: -8, scale: 1.12, filter: "blur(" + 7 * P + "px)", duration: 0.2, ease: "power3.in" }, 3.8);
        window.__timelines["h2-film"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
