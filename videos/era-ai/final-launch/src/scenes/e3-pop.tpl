<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e3-pop { background: #000; }
    #e3-edit { position: absolute; inset: 0; clip-path: inset(0 100% 0 0); }
    #e3-punch { position: absolute; inset: 0; transform-origin: 50% 56%; }
    #e3-ln { top: 0; bottom: 0; left: 0; width: calc(6 * var(--p)); margin-left: calc(-3 * var(--p)); opacity: 0; }
    #e3-raw-tag { left: calc(84 * var(--p)); top: calc(76 * var(--p)); }
    #e3-title { position: absolute; left: 0; right: 0; top: 30%; display: flex; justify-content: center; }
    #e3-title div { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(220 * var(--p)); letter-spacing: -0.055em; line-height: 0.86; color: #F7F4EE; white-space: nowrap; text-align: center; text-shadow: 0 calc(10 * var(--p)) calc(50 * var(--p)) rgba(0,0,0,0.25); }
    #e3-title b { color: #FF5A1F; font-weight: 800; }
    #e3-title .br { display: none; }
    #e3-stk { position: absolute; left: 63%; top: 22%; width: calc(250 * var(--p)); height: calc(250 * var(--p)); }
    #e3-stk svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 calc(8 * var(--p)) calc(16 * var(--p)) rgba(0,0,0,0.35)); }
    #e3-stk span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(46 * var(--p)); line-height: 0.9; color: #12110F; letter-spacing: -0.03em; }
    #e3-arrow { position: absolute; left: 54%; top: 38%; width: calc(200 * var(--p)); height: calc(150 * var(--p)); overflow: visible; }
    #e3-ring { position: absolute; left: 34%; top: 66%; width: calc(420 * var(--p)); height: calc(150 * var(--p)); overflow: visible; }
    #e3-capw { position: absolute; left: 0; right: 0; top: 66%; display: flex; justify-content: center; gap: calc(20 * var(--p)); }
    #e3-capw .cw { display: block; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(84 * var(--p)); letter-spacing: -0.03em; line-height: 1; color: #fff; text-transform: uppercase;
      text-shadow: 0 calc(6 * var(--p)) 0 rgba(0,0,0,0.35), 0 calc(10 * var(--p)) calc(30 * var(--p)) rgba(0,0,0,0.5); }
    #e3-capw .hl { color: #12110F; background: #FF5A1F; padding: calc(4 * var(--p)) calc(18 * var(--p)) calc(8 * var(--p)); border-radius: calc(14 * var(--p)); text-shadow: none; }
    #e3-chips { right: calc(84 * var(--p)); top: calc(76 * var(--p)); flex-direction: column; align-items: flex-end; }
    #e3-tag .mono { color: #FFB596; }
    @container (aspect-ratio < 0.8) {
      #e3-title { top: 27%; } #e3-title div { font-size: calc(196 * var(--p)); } #e3-title .br { display: block; }
      #e3-stk { left: 60%; top: 25%; } #e3-arrow { left: 50%; top: 40%; } #e3-ring { left: 18%; top: 54%; }
      #e3-capw { top: 59%; } #e3-chips { right: auto; left: calc(50 * var(--p)); top: calc(30cqh); align-items: flex-start; display: none; }
      #e3-raw-tag { top: calc(470 * var(--p)); left: calc(40 * var(--p)); }
    }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) {
      #e3-title { top: 21%; } #e3-title div { font-size: calc(176 * var(--p)); } #e3-title .br2 { display: block; }
      #e3-chips { display: none; } #e3-capw { top: 64%; } #e3-stk { left: 64%; top: 30%; width: calc(200 * var(--p)); height: calc(200 * var(--p)); } #e3-stk span { font-size: calc(38 * var(--p)); }
      #e3-raw-tag { top: calc(200 * var(--p)); left: calc(40 * var(--p)); }
    }
    #e3-title .br2 { display: none; }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #e3-title .br2 { display: block; } }
  </style>

  <div id="e3-pop" data-composition-id="e3-pop" data-width="1920" data-height="1080">
    <video id="e3-v1" class="clip full" src="assets/footage/e3-skate-raw.mp4" muted playsinline data-start="0" data-duration="0.95" data-media-start="0" data-track-index="0"></video>
    <div id="e3-edit">
      <div id="e3-punch">
        <video id="e3-plate" class="clip full" src="assets/footage/e3-skate-edit.mp4" muted playsinline data-start="0.7" data-duration="2.8" data-media-start="0" data-playback-rate="0.83" data-track-index="1"></video>
        <div id="e3-title"><div>NO DAYS<span class="br2"></span><span class="br"></span> <b>OFF</b></div></div>
        <video id="e3-matte" class="clip full" src="assets/footage/e3-skate-matte.webm" muted playsinline data-start="0.7" data-duration="2.8" data-media-start="0" data-playback-rate="0.83" data-track-index="2"></video>
      </div>
    </div>
    <div class="line-o" id="e3-ln"></div>
    <div class="chip" id="e3-raw-tag"><i style="background:#9a958c;box-shadow:none"></i>RAW · NO GRAPHICS</div>
    <svg id="e3-arrow" viewBox="0 0 200 150"><path id="e3-arp" d="M190 10 C 140 20, 70 40, 30 120" fill="none" stroke="#F7F4EE" stroke-width="8" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" /><path id="e3-arh" d="M12 98 L30 124 L56 108" fill="none" stroke="#F7F4EE" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /></svg>
    <div id="e3-stk"><svg viewBox="0 0 100 100"><polygon fill="#FF5A1F" points="50,2 59,19 78,11 76,31 96,35 83,50 96,65 76,69 78,89 59,81 50,98 41,81 22,89 24,69 4,65 17,50 4,35 24,31 22,11 41,19" /><circle cx="50" cy="50" r="34" fill="#FFD9C7" /></svg><span>FIRST<br>TRY!</span></div>
    <div id="e3-capw"><div class="cw" id="e3-k1">landed</div><div class="cw hl" id="e3-k2">it.</div></div>
    <div class="scrim-t" id="e3-scrim"></div>
    <div class="tagl shadow" id="e3-tag"><span class="mono">POP-UPS · FULL MOTION · HYBRID</span><span class="disp" id="e3-t1">Every motion type. </span><span class="serif" id="e3-t2">One edit.</span></div>
    <div class="chips" id="e3-chips"><div class="chip" id="e3-c1"><i></i>POP-UP · STICKER</div><div class="chip" id="e3-c2"><i style="background:#E5484D;box-shadow:0 0 10px #E5484D"></i>FULL MOTION · KINETIC TYPE</div><div class="chip" id="e3-c3"><i style="background:#4F7BFF;box-shadow:0 0 10px #4F7BFF"></i>HYBRID · TEXT BEHIND SUBJECT</div></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        tl.fromTo("#e3-raw-tag", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.05);
        tl.to("#e3-raw-tag", { opacity: 0, duration: 0.12 }, 0.66);
        tl.fromTo("#e3-edit", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.34, ease: "power3.inOut" }, 0.67);
        tl.set("#e3-ln", { opacity: 1 }, 0.67);
        tl.fromTo("#e3-ln", { x: 0 }, { x: W, duration: 0.34, ease: "power3.inOut" }, 0.67);
        tl.to("#e3-ln", { opacity: 0, duration: 0.1 }, 1.01);
        tl.fromTo("#e3-punch", { scale: 1.0 }, { scale: 1.22, duration: 2.6, ease: "power2.out" }, 0.7);
        // HYBRID: title behind the skater
        tl.fromTo("#e3-title div", { opacity: 0, y: 90 * P, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "expo.out" }, 0.95);
        // POP-UPS: sticker, arrow, ring
        tl.fromTo("#e3-stk", { opacity: 0, scale: 0.2, rotation: -40 }, { opacity: 1, scale: 1, rotation: -10, duration: 0.42, ease: "back.out(2.6)" }, 1.2);
        tl.to("#e3-stk", { rotation: -6, scale: 1.05, duration: 1.4, ease: "sine.inOut" }, 1.62);
        tl.fromTo("#e3-arp", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, 1.45);
        tl.fromTo("#e3-arh", { opacity: 0 }, { opacity: 1, duration: 0.08 }, 1.72);
        tl.set("#e3-arrow", { opacity: 1 }, 0);
        // FULL MOTION: kinetic captions
        tl.fromTo("#e3-k1", { opacity: 0, scale: 0.5, y: 20 * P }, { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: "back.out(3)" }, 2.05);
        tl.fromTo("#e3-k2", { opacity: 0, scale: 0.5, y: 20 * P }, { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: "back.out(3)" }, 2.25);
        // tagline + chips
        tl.fromTo("#e3-scrim", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.9);
        tl.fromTo("#e3-tag .mono", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.0);
        splitWords("#e3-t1"); rise(tl, "#e3-t1", 1.0, { stagger: 0.07 });
        tl.fromTo("#e3-t2", { opacity: 0, y: 26 * P }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, 1.3);
        [["#e3-c1", 1.25], ["#e3-c2", 1.95], ["#e3-c3", 1.0]].forEach(([id, t]) => tl.fromTo(id, { opacity: 0, x: 30 * P }, { opacity: 1, x: 0, duration: 0.28, ease: "expo.out" }, t));
        tl.to("#e3-pop", { x: -0.12 * W, filter: "blur(" + 14 * P + "px)", duration: 0.16, ease: "power3.in" }, 3.34);
        window.__timelines["e3-pop"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
