<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e2-cinematic { background: #000; }
    #e2-push { position: absolute; inset: 0; transform-origin: 50% 52%; }
    #e2-edit { position: absolute; inset: 0; clip-path: inset(0 100% 0 0); }
    #e2-ln { top: 0; bottom: 0; left: 0; width: calc(6 * var(--p)); margin-left: calc(-3 * var(--p)); opacity: 0; }
    #e2-raw-tag { left: calc(84 * var(--p)); top: calc(76 * var(--p)); }
    #e2-bt, #e2-bb { position: absolute; left: 0; right: 0; height: 0; background: #000; }
    #e2-bt { top: 0; } #e2-bb { bottom: 0; }
    #e2-title { position: absolute; left: 0; right: 0; top: 15.5%; display: flex; justify-content: center; }
    #e2-title div { font-family: "Bricolage Grotesque", sans-serif; font-weight: 600; font-size: calc(86 * var(--p)); letter-spacing: 0.42em; margin-right: -0.42em; color: #F7F4EE; text-shadow: 0 calc(6 * var(--p)) calc(40 * var(--p)) rgba(0,0,0,0.6); white-space: nowrap; }
    #e2-sub { position: absolute; left: 0; right: 0; top: calc(15.5% + 108 * var(--p)); text-align: center; font-size: calc(19 * var(--p)); color: #FFFFFF; text-shadow: 0 1px calc(10 * var(--p)) rgba(0,0,0,0.9), 0 0 calc(3 * var(--p)) rgba(0,0,0,0.8); }
    #e2-cap { position: absolute; left: calc(84 * var(--p)); right: calc(84 * var(--p)); top: 0; height: var(--bar); display: flex; align-items: center; justify-content: space-between; gap: calc(30 * var(--p)); }
    #e2-cap .ln { display: flex; align-items: baseline; gap: calc(16 * var(--p)); white-space: nowrap; }
    #e2-cap .disp { font-size: calc(54 * var(--p)); }
    #e2-cap .serif { font-size: calc(64 * var(--p)); }
    #e2-cap .chips { position: relative; }
    @container (aspect-ratio < 1.2) {
      #e2-cap { flex-direction: column; justify-content: center; left: 5cqw; right: 5cqw; gap: calc(18 * var(--p)); }
      #e2-cap .ln { flex-wrap: wrap; justify-content: center; }
      #e2-title div { font-size: calc(64 * var(--p)); }
      #e2-raw-tag { left: calc(40 * var(--p)); top: calc(40 * var(--p)); }
    }
    @container (aspect-ratio < 1.2) { #e2-title { top: 26%; } #e2-sub { top: calc(26% + 84 * var(--p)); } }
    @container (aspect-ratio < 0.8) { #e2-title { top: 23%; } #e2-sub { top: calc(23% + 84 * var(--p)); } #e2-cap .disp { font-size: calc(64 * var(--p)); } #e2-cap .serif { font-size: calc(76 * var(--p)); } #e2-raw-tag { top: calc(320 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #e2-cap .chips { display: none; } }
  </style>

  <div id="e2-cinematic" data-composition-id="e2-cinematic" data-width="1920" data-height="1080">
    <div id="e2-push">
      <video id="e2-v1" class="clip full" src="assets/footage/e2-moto-raw.mp4" muted playsinline data-start="0" data-duration="1.25" data-media-start="0" data-track-index="0"></video>
      <div id="e2-edit">
        <video id="e2-v2" class="clip full" src="assets/footage/e2-moto-cine.mp4" muted playsinline data-start="0.8" data-duration="2.7" data-media-start="0.8" data-track-index="1"></video>
      </div>
    </div>
    <div class="line-o" id="e2-ln"></div>
    <div class="chip" id="e2-raw-tag"><i style="background:#9a958c;box-shadow:none"></i>RAW · FLAT LOG</div>
    <div id="e2-title"><div>THE LONG WAY</div></div>
    <div class="mono" id="e2-sub">a film by you · graded by ERA</div>
    <div id="e2-bt"></div><div id="e2-bb"></div>
    <div id="e2-cap">
      <div class="ln"><span class="disp" id="e2-t1">Edited like the pros.</span><span class="serif" id="e2-t2">Every look moves.</span></div>
      <div class="chips"><div class="chip" id="e2-c1"><i></i>GRADE · TEAL / ORANGE</div><div class="chip" id="e2-c2"><i></i>2.39 : 1</div></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // letterbox height per format: 2.39:1 on 16:9, 1.85:1 on 1:1, 4:5 on 9:16
        const ar = WIDE ? 2.39 : SQ ? 1.85 : 0.8; const bar = Math.max(0, (H - W / ar) / 2);
        __root.style.setProperty("--bar", bar + "px");
        q("#e2-c2").lastChild.textContent = WIDE ? "2.39 : 1" : SQ ? "1.85 : 1" : "4 : 5 LETTERBOX";
        tl.fromTo("#e2-raw-tag", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.05);
        tl.to("#e2-raw-tag", { opacity: 0, duration: 0.12 }, 0.85);
        tl.fromTo("#e2-edit", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.36, ease: "power3.inOut" }, 0.87);
        tl.set("#e2-ln", { opacity: 1 }, 0.87);
        tl.fromTo("#e2-ln", { x: 0 }, { x: W, duration: 0.36, ease: "power3.inOut" }, 0.87);
        tl.to("#e2-ln", { opacity: 0, duration: 0.1 }, 1.23);
        tl.fromTo(["#e2-bt", "#e2-bb"], { height: 0 }, { height: bar, duration: 0.5, ease: "expo.inOut" }, 1.0);
        tl.fromTo("#e2-push", { scale: 1.0 }, { scale: 1.1, duration: 3.5, ease: "none" }, 0);
        tl.fromTo("#e2-title div", { opacity: 0, scaleX: 1.3, filter: "blur(" + 10 * P + "px)" }, { opacity: 1, scaleX: 1, filter: "blur(0px)", duration: 1.1, ease: "power3.out" }, 1.35);
        tl.fromTo("#e2-sub", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 1.8);
        splitWords("#e2-t1");
        rise(tl, "#e2-t1", 1.25, { stagger: 0.06, y: 24 });
        tl.fromTo("#e2-t2", { opacity: 0, y: 20 * P }, { opacity: 1, y: 0, duration: 0.45, ease: "expo.out" }, 1.55);
        tl.fromTo("#e2-c1", { opacity: 0, y: -12 * P }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, 1.45);
        tl.fromTo("#e2-c2", { opacity: 0, y: -12 * P }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, 1.55);
        tl.to("#e2-cinematic", { x: -0.12 * W, filter: "blur(" + 14 * P + "px)", duration: 0.16, ease: "power3.in" }, 3.34);
        window.__timelines["e2-cinematic"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
