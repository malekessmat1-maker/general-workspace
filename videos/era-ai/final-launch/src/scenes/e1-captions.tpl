<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e1-captions { background: #0A0908; }
    #e1-edit { position: absolute; inset: 0; clip-path: inset(0 100% 0 0); }
    #e1-ln { top: 0; bottom: 0; left: 0; width: calc(6 * var(--p)); margin-left: calc(-3 * var(--p)); opacity: 0; }
    #e1-raw-tag { left: calc(84 * var(--p)); top: calc(76 * var(--p)); }
    #e1-cntw { position: absolute; left: calc(50cqw - 740 * var(--p) + 56 * var(--p)); right: 0; top: calc(330 * var(--p)); display: flex; }
    #e1-cnt { position: relative; }
    #e1-cnt span { display: none; color: #FF5A1F; }
    @container (aspect-ratio < 1.2) { #e1-raw-tag { left: calc(30 * var(--p)); top: calc(26 * var(--p)); } #e1-cntw { left: 0; justify-content: center; top: calc(50cqh + 28.125cqw + 24 * var(--p)); } }
    @container (aspect-ratio < 0.8) { #e1-cntw { top: calc(27cqh + 56.25cqw + 26 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #e1-cntw { display: none; } }
  </style>

  <div id="e1-captions" data-composition-id="e1-captions" data-width="1920" data-height="1080">
    <img class="cardbg" id="e1-bg" src="assets/img/bg-e1-looks.jpg" alt="" />
    <div class="card" id="e1-card">
      <video id="e1-v1" class="clip full" src="assets/footage/e1-raw.mp4" muted playsinline data-start="0" data-duration="0.95" data-media-start="0.6" data-track-index="0"></video>
      <div id="e1-edit">
        <video id="e1-v2" class="clip full" src="assets/footage/e1-looks.mp4" muted playsinline data-start="0.7" data-duration="2.8" data-media-start="0" data-track-index="1"></video>
      </div>
      <div class="line-o" id="e1-ln"></div>
      
    </div>
    
    <div class="tagl oncard shadow" id="e1-tag"><span class="mono">13 CAPTION TEMPLATES</span><span class="disp" id="e1-t1">Captions people </span><span class="serif" id="e1-t2">actually read.</span></div>
    <div id="e1-cntw"><div class="chip" id="e1-cnt"><i></i>CAPTION LOOK <span>01</span><span>02</span><span>03</span><span>04</span>/13</div></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        tl.fromTo("#e1-card", { scale: 1.06 }, { scale: 1, duration: 0.6, ease: "expo.out" }, 0);
        // ENTER: the orange light-line wipes raw into the captioned edit
        tl.fromTo("#e1-edit", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.32, ease: "power3.inOut" }, 0.72);
        tl.set("#e1-ln", { opacity: 1 }, 0.72);
        tl.fromTo("#e1-ln", { x: 0 }, { x: q("#e1-card").clientWidth, duration: 0.32, ease: "power3.inOut" }, 0.72);
        tl.to("#e1-ln", { opacity: 0, duration: 0.1 }, 1.04);
        // tagline
        
        tl.fromTo("#e1-tag .mono", { opacity: 0, x: -20 * P }, { opacity: 1, x: 0, duration: 0.3, ease: "expo.out" }, 0.95);
        splitWords("#e1-t1");
        rise(tl, "#e1-t1", 1.0, { stagger: 0.07 });
        tl.fromTo("#e1-t2", { opacity: 0, y: 30 * P }, { opacity: 1, y: 0, duration: 0.45, ease: "expo.out" }, 1.25);
        // caption-look counter, in sync with the looks changing inside the real ERA clip
        const sp = qa("#e1-cnt span");
        tl.fromTo("#e1-cnt", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(3)" }, 1.1);
        [0.7, 1.575, 2.45, 3.325].forEach((t, k) => { tl.set(sp[k], { display: "inline" }, t); if (k < 3) tl.set(sp[k], { display: "none" }, [1.575, 2.45, 3.325][k]);
          tl.fromTo("#e1-cnt", { scale: 1.12 }, { scale: 1, duration: 0.2, ease: "power2.out" }, Math.max(1.1, t)); });
        tl.to(["#e1-tag", "#e1-cnt"], { opacity: 0, duration: 0.18 }, 3.3);
        window.__timelines["e1-captions"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
