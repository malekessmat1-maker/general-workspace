<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #c-climax { background: #000; }
    #c-push { position: absolute; inset: 0; }
    #c-flash { position: absolute; inset: 0; background: #FFF4EC; opacity: 0; }
    #c-words { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #c-words .wd { position: absolute; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(200 * var(--p)); letter-spacing: -0.05em; line-height: 1; color: #F7F4EE; white-space: nowrap; opacity: 0;
      text-shadow: 0 calc(8 * var(--p)) calc(40 * var(--p)) rgba(0,0,0,0.55); }
    #c-words .wd.o { color: #FF5A1F; font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; letter-spacing: -0.01em; font-size: calc(260 * var(--p)); }
    @container (aspect-ratio < 0.8) { #c-words .wd { font-size: calc(170 * var(--p)); } }
  </style>

  <div id="c-climax" data-composition-id="c-climax" data-width="1920" data-height="1080">
    <div id="c-push"><video id="c-v" class="clip full" src="assets/footage/c-climax.mp4" muted playsinline data-start="0" data-duration="2.5" data-media-start="0" data-track-index="0"></video></div>
    <div id="c-words"><div class="wd">captions.</div><div class="wd">cinematic.</div><div class="wd">pop.</div><div class="wd">9:16.</div><div class="wd">your style.</div><div class="wd o">done.</div></div>
    <div id="c-flash"></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        tl.fromTo("#c-push", { scale: 1.0 }, { scale: 1.18, duration: 2.5, ease: "power2.in" }, 0);
        const ws = qa("#c-words .wd"); const at = [0.0, 0.5, 1.0, 1.25, 1.5, 2.1]; const until = [0.4, 0.9, 1.2, 1.45, 1.75, 2.42];
        ws.forEach((w, k) => { tl.fromTo(w, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.12, ease: "expo.out" }, at[k]); tl.set(w, { opacity: 0 }, until[k]); });
        // slam (47.35): white hit, then a hard cut to black at the end of the slot
        tl.fromTo("#c-flash", { opacity: 0 }, { opacity: 0.85, duration: 0.04 }, 2.33);
        tl.to("#c-flash", { opacity: 0, duration: 0.12 }, 2.37);
        window.__timelines["c-climax"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
