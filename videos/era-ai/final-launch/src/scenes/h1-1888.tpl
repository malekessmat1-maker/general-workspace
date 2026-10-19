<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #h1-1888 { background: #000; }
    #h1-1888 .gw { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #h1-1888 #h1-gate { box-shadow: 0 0 0 calc(2 * var(--p)) rgba(255,230,190,0.06); }
    #h1-1888 #h1-vig { position: absolute; inset: 0; background: radial-gradient(ellipse 72% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(10,6,2,0.78) 100%); }
    #h1-1888 #h1-flk { position: absolute; inset: 0; background: #000; opacity: 0; }
    #h1-1888 #h1-dust { position: absolute; inset: 0; }
    #h1-1888 .dst { position: absolute; border-radius: 50%; background: rgba(255,244,220,0.85); }
    #h1-1888 .scr { position: absolute; top: 0; bottom: 0; width: calc(2 * var(--p)); background: rgba(255,240,210,0.35); }
    /* film strip for the match cut into the cutting room */
    #h1-strip { position: absolute; left: 50%; top: 50%; width: calc(560 * var(--p)); height: calc(2600 * var(--p)); margin-left: calc(-280 * var(--p)); margin-top: calc(-1300 * var(--p)); opacity: 0;
      background: #120d08; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(40 * var(--p)); }
    #h1-strip::before, #h1-strip::after { content: ""; position: absolute; top: 0; bottom: 0; width: calc(34 * var(--p));
      background: repeating-linear-gradient(to bottom, transparent 0 calc(18 * var(--p)), #e9dcc4 calc(18 * var(--p)) calc(44 * var(--p)), transparent calc(44 * var(--p)) calc(62 * var(--p))); opacity: 0.85; }
    #h1-strip::before { left: calc(12 * var(--p)); } #h1-strip::after { right: calc(12 * var(--p)); }
    #h1-strip img { display: block; width: calc(440 * var(--p)); height: calc(330 * var(--p)); object-fit: cover; filter: sepia(0.6) contrast(1.05); }
    #h1-label { left: calc(64 * var(--p)); top: calc(56 * var(--p)); font-size: calc(17 * var(--p)); color: rgba(243,236,220,0.82); }
    #h1-label b { color: #FF5A1F; font-weight: 500; }
    #h1-type { position: absolute; left: 6cqw; right: 6cqw; bottom: 9.5cqh; text-align: center; }
    #h1-type .l1 { font-size: calc(70 * var(--p)); margin-bottom: calc(10 * var(--p)); }
    #h1-type .l2 { font-size: calc(92 * var(--p)); }
    #h1-type .serif { font-size: calc(118 * var(--p)); line-height: 0.8; }
    @container (aspect-ratio < 0.8) {
      #h1-type { top: 57cqh; bottom: auto; left: 7cqw; right: 7cqw; }
      #h1-type .l2 { font-size: calc(86 * var(--p)); }
      #h1-label { top: 3.6cqh; left: 0; right: 0; text-align: center; }
    }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) {
      #h1-type .l2 { font-size: calc(76 * var(--p)); } #h1-type .serif { font-size: calc(98 * var(--p)); } #h1-type { bottom: 8cqh; }
    }
  </style>

  <div id="h1-1888" data-composition-id="h1-1888" data-width="1920" data-height="1080">
    <div id="h1-strip"><img src="assets/img/rh-0.4.jpg" alt="" /><img src="assets/img/rh-1.2.jpg" alt="" /><img id="h1-mid" src="assets/img/rh-2.0.jpg" alt="" /><img src="assets/img/rh-2.9.jpg" alt="" /><img src="assets/img/rh-1.6.jpg" alt="" /></div>
    <div class="gw" id="h1-gw">
      <div class="gate43" id="h1-gate">
        <video id="h1-v" class="clip full" src="assets/footage/h0-roundhay.mp4" muted playsinline data-start="0.3" data-duration="2.7" data-media-start="0" data-track-index="0"></video>
        <div id="h1-vig"></div>
        <div id="h1-dust"></div>
        <div id="h1-flk"></div>
      </div>
    </div>
    <div class="scrim-b" id="h1-scrim"></div>
    <div class="tag" id="h1-label">LEEDS · 14 OCT <b>1888</b> · ROUNDHAY GARDEN SCENE</div>
    <div id="h1-type" class="shadow">
      <div class="disp l1" id="h1-t1">In 1888,</div>
      <div class="disp l2" id="h1-t2">someone filmed the first <span class="serif">moment.</span></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // dust + scratches (seeded), each lives a frame or two
        const r = seeded(1888); const dust = q("#h1-dust");
        for (let k = 0; k < 26; k++) {
          const d = document.createElement("i"); const big = r() < 0.25;
          d.className = big ? "scr" : "dst";
          if (!big) { const s = (2 + r() * 5) * P; d.style.width = s + "px"; d.style.height = s * (0.6 + r()) + "px"; d.style.top = r() * 100 + "%"; }
          d.style.left = r() * 100 + "%"; d.style.opacity = 0; dust.appendChild(d);
          const t0 = 0.35 + r() * 2.6; tl.set(d, { opacity: 0.4 + r() * 0.6 }, t0); tl.set(d, { opacity: 0 }, t0 + (big ? 0.12 : 0.05));
        }
        // projector start: black, then an iris opens on the garden
        tl.fromTo("#h1-gate", { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)", duration: 0.6, ease: "power2.out" }, 0.3);
        tl.fromTo("#h1-gate", { filter: "brightness(2.2)" }, { filter: "brightness(1)", duration: 0.5, ease: "power2.out" }, 0.3);
        flicker(tl, "#h1-flk", 0.3, 3.0, 0, 0.18, 21);
        weave(tl, "#h1-gw", 0.3, 2.55, 3.2, 5);
        tl.fromTo("#h1-label", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.45);
        tl.fromTo("#h1-scrim", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.5);
        splitWords("#h1-t1"); splitWords("#h1-t2");
        rise(tl, "#h1-t1", 0.6, { stagger: 0.08 });
        rise(tl, "#h1-t2", 1.25, { stagger: 0.075 });
        // match cut: the frame shrinks into a strip of film and the strip runs up into the cutting room
        tl.to(["#h1-type", "#h1-label", "#h1-scrim"], { opacity: 0, duration: 0.2, ease: "power2.in" }, 2.45);
        const gh = q("#h1-gate").getBoundingClientRect().height || 810 * P;
        const sc = (330 * P) / gh;
        tl.to("#h1-gw", { scale: sc, duration: 0.32, ease: "power3.inOut" }, 2.5);
        tl.set("#h1-strip", { opacity: 1 }, 2.72);
        tl.set("#h1-gw", { opacity: 0 }, 2.74);
        tl.fromTo("#h1-strip", { y: 0 }, { y: -1500 * P, duration: 0.26, ease: "power3.in" }, 2.74);
        tl.fromTo("#h1-strip", { filter: "blur(0px)" }, { filter: "blur(" + 10 * P + "px)", duration: 0.26, ease: "power3.in" }, 2.74);
        window.__timelines["h1-1888"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
