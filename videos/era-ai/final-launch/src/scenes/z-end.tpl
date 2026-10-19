<!doctype html>
<html data-composition-variables='[{"id":"mode","type":"enum","label":"Mode","default":"hero","options":[{"value":"hero","label":"Hero"},{"value":"teaser","label":"Teaser"}]}]'><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #z-end { background: #050404; perspective: calc(2400 * var(--p)); color: #12110F; }
    #ze-card { position: absolute; inset: 0; background: #F3F0E8; transform-style: preserve-3d; overflow: hidden; }
    #ze-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(18,17,15,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(18,17,15,0.05) 1px, transparent 1px); background-size: calc(64 * var(--p)) calc(64 * var(--p)); }
    #ze-warm { position: absolute; left: 50%; top: 40%; width: calc(1500 * var(--p)); height: calc(900 * var(--p)); margin-left: calc(-750 * var(--p)); margin-top: calc(-450 * var(--p)); background: radial-gradient(ellipse, rgba(255,90,31,0.16), rgba(255,90,31,0) 62%); }
    #ze-edge { position: absolute; inset: 0; background: radial-gradient(ellipse 85% 80% at 50% 45%, transparent 60%, rgba(214,206,190,0.75) 100%); }
    #ze-stack { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(54 * var(--p)); padding-bottom: calc(30 * var(--p)); }
    #ze-logo { display: flex; align-items: center; gap: calc(44 * var(--p)); }
    #ze-mark { width: calc(206 * var(--p)); height: calc(172 * var(--p)); overflow: visible; flex: none; }
    #ze-word { position: relative; font-family: "Bricolage Grotesque", sans-serif; font-weight: 700; font-size: calc(230 * var(--p)); letter-spacing: -0.05em; line-height: 1; margin-top: calc(-44 * var(--p)); margin-right: calc(70 * var(--p)); color: #12110F; }
    #ze-ai { position: absolute; right: calc(-90 * var(--p)); top: calc(34 * var(--p)); font-family: "Inter", sans-serif; font-weight: 700; font-size: calc(58 * var(--p)); letter-spacing: 0; color: #B8340A; }
    #ze-tag { display: flex; align-items: baseline; justify-content: center; flex-wrap: wrap; column-gap: calc(22 * var(--p)); text-align: center; padding: 0 5cqw; }
    #ze-tag .disp { font-size: calc(82 * var(--p)); color: #12110F; }
    #ze-tag .serif { font-size: calc(96 * var(--p)); color: #B8340A; }
    #ze-pillw { height: calc(104 * var(--p)); display: flex; align-items: center; justify-content: center; }
    #ze-pill { position: relative; height: calc(104 * var(--p)); border-radius: 999px; background: #FF5A1F; overflow: hidden; box-shadow: 0 calc(24 * var(--p)) calc(60 * var(--p)) rgba(255,90,31,0.4), inset 0 calc(2 * var(--p)) 0 rgba(255,255,255,0.4); }
    #ze-gloss { position: absolute; left: 6%; right: 6%; top: calc(4 * var(--p)); height: 42%; border-radius: 999px; background: linear-gradient(180deg, rgba(255,255,255,0.36), rgba(255,255,255,0)); }
    .ze-pl { position: absolute; left: 0; top: 0; height: 100%; display: flex; align-items: center; gap: calc(16 * var(--p)); white-space: nowrap; padding: 0 calc(46 * var(--p)); }
    #ze-pl1 { font-family: "Inter", sans-serif; font-weight: 700; font-size: calc(40 * var(--p)); color: #12110F; }
    #ze-pl1 svg { width: calc(40 * var(--p)); height: calc(40 * var(--p)); }
    #ze-pl2 { opacity: 0; font-family: "JetBrains Mono", monospace; font-weight: 500; font-size: calc(38 * var(--p)); color: #F3F0E8; letter-spacing: 0.01em; }
    #ze-pl2 i { display: block; width: calc(18 * var(--p)); height: calc(18 * var(--p)); border-radius: 50%; background: #FF5A1F; box-shadow: 0 0 calc(14 * var(--p)) #FF5A1F; }
    #ze-pow { position: absolute; left: 0; right: 0; bottom: calc(64 * var(--p)); text-align: center; font-family: "JetBrains Mono", monospace; font-size: calc(19 * var(--p)); letter-spacing: 0.22em; color: #5E5A52; }
    #ze-pow b { color: #B8340A; font-weight: 500; }
    @container (aspect-ratio < 0.8) {
      #ze-stack { gap: calc(70 * var(--p)); padding-bottom: 6cqh; }
      #ze-tag { flex-direction: column; align-items: center; row-gap: calc(6 * var(--p)); }
      #ze-tag .disp { font-size: calc(92 * var(--p)); } #ze-tag .serif { font-size: calc(104 * var(--p)); }
      #ze-pow { bottom: 21cqh; }
    }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #ze-word { font-size: calc(200 * var(--p)); } #ze-mark { width: calc(180 * var(--p)); height: calc(150 * var(--p)); } #ze-tag .disp { font-size: calc(66 * var(--p)); } #ze-tag .serif { font-size: calc(78 * var(--p)); } #ze-stack { gap: calc(46 * var(--p)); } }
  </style>

  <div id="z-end" data-composition-id="z-end" data-width="1920" data-height="1080">
    <div id="ze-card">
      <div id="ze-grid"></div><div id="ze-warm"></div><div id="ze-edge"></div>
      <div id="ze-stack">
        <div id="ze-logo">
          <svg id="ze-mark" viewBox="0 0 240 200">
            <rect class="ze-bar" x="10" y="30" width="150" height="34" rx="17" fill="#12110F" />
            <rect class="ze-bar" x="10" y="83" width="110" height="34" rx="17" fill="#12110F" />
            <rect class="ze-bar" x="10" y="136" width="150" height="34" rx="17" fill="#12110F" />
            <g id="ze-stk"><rect x="176" y="26" width="12" height="168" rx="6" fill="#FF5A1F" /><polygon points="160,6 204,6 186,32 178,32" fill="#FF5A1F" /></g>
          </svg>
          <div id="ze-word">era<div id="ze-ai">AI</div></div>
        </div>
        <div id="ze-tag"><span class="disp" id="ze-t1">Your idea in.</span><span class="serif" id="ze-t2">A finished video out.</span></div>
        <div id="ze-pillw"><div id="ze-pill"><div id="ze-gloss"></div>
          <div class="ze-pl" id="ze-pl1">Start creating<svg viewBox="0 0 24 24" fill="none" stroke="#12110F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></div>
          <div class="ze-pl" id="ze-pl2"><i></i>eraaistudio.vercel.app</div>
        </div></div>
      </div>
      <div id="ze-pow">POWERED BY <b>VIVI 2.0</b></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const TEASE = sceneMode() === "teaser"; const T = (x) => (TEASE ? x * 0.5 : x); const D = (d) => (TEASE ? d * 0.7 : d);
        const tl = gsap.timeline({ paused: true });
        // pill widths for the morph (measured, so the label always fits)
        const w1 = q("#ze-pl1").offsetWidth, w2 = q("#ze-pl2").offsetWidth;
        q("#ze-pill").style.width = w1 + "px"; q("#ze-pl2").style.left = "50%"; q("#ze-pl2").style.marginLeft = (-w2 / 2) + "px";
        tl.fromTo("#ze-card", { rotationY: 90 }, { rotationY: 0, duration: D(0.32), ease: "power3.out" }, 0);
        tl.fromTo("#ze-stk", { y: -70, opacity: 0 }, { y: 0, opacity: 1, duration: D(0.35), ease: "back.out(2.2)" }, T(0.16));
        qa(".ze-bar").forEach((b, k) => tl.fromTo(b, { scaleX: 0, transformOrigin: "10px 50%" }, { scaleX: 1, duration: D(0.4), ease: "expo.out" }, T(0.2) + k * 0.05));
        tl.fromTo("#ze-word", { opacity: 0, x: -30 * P, filter: "blur(" + 8 * P + "px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: D(0.45), ease: "expo.out" }, T(0.42));
        tl.fromTo("#ze-ai", { opacity: 0, scale: 0.3, rotation: -20 }, { opacity: 1, scale: 1, rotation: 0, duration: D(0.3), ease: "back.out(3)" }, T(0.66));
        splitWords("#ze-t1"); rise(tl, "#ze-t1", T(1.0), { stagger: TEASE ? 0.04 : 0.07, dur: D(0.5), y: 34 });
        tl.fromTo("#ze-t2", { opacity: 0, y: 28 * P, filter: "blur(" + 8 * P + "px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: D(0.55), ease: "expo.out" }, T(1.3));
        tl.fromTo("#ze-pill", { opacity: 0, scale: 0.5, y: 30 * P }, { opacity: 1, scale: 1, y: 0, duration: D(0.45), ease: "back.out(2.4)" }, T(2.0));
        // morph: "Start creating ->" becomes the URL
        tl.to("#ze-pl1", { opacity: 0, y: -20 * P, duration: D(0.2), ease: "power2.in" }, T(3.2));
        tl.to("#ze-pill", { width: w2, backgroundColor: "#12110F", boxShadow: "0 " + 24 * P + "px " + 60 * P + "px rgba(18,17,15,0.35)", duration: D(0.45), ease: "expo.inOut" }, T(3.2));
        tl.fromTo("#ze-pl2", { opacity: 0, y: 20 * P }, { opacity: 1, y: 0, duration: D(0.3), ease: "expo.out" }, T(3.42));
        tl.to("#ze-gloss", { opacity: 0.25, duration: 0.3 }, T(3.2));
        tl.fromTo("#ze-pow", { opacity: 0 }, { opacity: 1, duration: 0.5 }, T(2.4));
        tl.fromTo("#ze-warm", { scale: 0.9 }, { scale: 1.08, duration: TEASE ? 2.5 : 5, ease: "none" }, 0);
        window.__timelines["z-end"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
