<!doctype html>
<html data-composition-variables='[{"id":"mode","type":"enum","label":"Mode","default":"hero","options":[{"value":"hero","label":"Hero"},{"value":"teaser","label":"Teaser"}]}]'><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #t-turn { background: #050404; }
    #tt-glow { position: absolute; left: 50%; top: 50%; width: calc(1400 * var(--p)); height: calc(700 * var(--p)); margin-left: calc(-700 * var(--p)); margin-top: calc(-350 * var(--p)); background: radial-gradient(ellipse, rgba(255,90,31,0.22), rgba(255,90,31,0) 62%); opacity: 0; }
    #tt-line { left: 0; top: 50%; width: 100%; height: calc(4 * var(--p)); margin-top: calc(-2 * var(--p)); transform-origin: 0 50%; }
    #tt-head { position: absolute; top: 50%; left: 0; width: calc(26 * var(--p)); height: calc(60 * var(--p)); margin-top: calc(-30 * var(--p)); margin-left: calc(-13 * var(--p)); }
    #tt-head svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 0 calc(10 * var(--p)) #FF5A1F); }
    #tt-a { position: absolute; left: 6cqw; right: 6cqw; bottom: calc(50cqh + 40 * var(--p)); text-align: center; font-size: calc(92 * var(--p)); }
    #tt-b { position: absolute; left: 6cqw; right: 6cqw; top: calc(50cqh + 26 * var(--p)); text-align: center; font-size: calc(140 * var(--p)); line-height: 1; }
    #tt-logo { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: calc(40 * var(--p)); }
    #tt-mark { width: calc(190 * var(--p)); height: calc(158 * var(--p)); overflow: visible; flex: none; }
    #tt-word { position: relative; font-family: "Bricolage Grotesque", sans-serif; font-weight: 700; font-size: calc(210 * var(--p)); letter-spacing: -0.05em; line-height: 1; color: #F7F4EE; margin-top: calc(-40 * var(--p)); }
    #tt-ai { position: absolute; right: calc(-84 * var(--p)); top: calc(30 * var(--p)); font-family: "Inter", sans-serif; font-weight: 700; font-size: calc(54 * var(--p)); letter-spacing: 0; color: #FF5A1F; }
    #tt-line, #tt-head, #tt-a, #tt-b, #tt-logo, #tt-glow { opacity: 0; }
    #tt-flash { position: absolute; inset: 0; background: #FFF4EC; opacity: 0; }
    @container (aspect-ratio < 0.8) { #tt-a { font-size: calc(84 * var(--p)); } #tt-b { font-size: calc(128 * var(--p)); } }
  </style>

  <div id="t-turn" data-composition-id="t-turn" data-width="1920" data-height="1080">
    <div id="tt-glow"></div>
    <div class="line-o" id="tt-line"></div>
    <div id="tt-head"><svg viewBox="0 0 26 60"><polygon points="0,0 26,0 17,14 9,14" fill="#FF5A1F" /><rect x="11" y="12" width="4" height="48" rx="2" fill="#FF5A1F" /></svg></div>
    <div class="disp" id="tt-a">What if the edit…</div>
    <div class="serif" id="tt-b">just happened?</div>
    <div id="tt-logo">
      <svg id="tt-mark" viewBox="0 0 240 200">
        <rect class="tt-bar" x="10" y="30" width="150" height="34" rx="17" fill="#F3F0E8" />
        <rect class="tt-bar" x="10" y="83" width="110" height="34" rx="17" fill="#F3F0E8" />
        <rect class="tt-bar" x="10" y="136" width="150" height="34" rx="17" fill="#F3F0E8" />
        <g id="tt-stk"><rect x="176" y="26" width="12" height="168" rx="6" fill="#FF5A1F" /><polygon points="160,6 204,6 186,32 178,32" fill="#FF5A1F" /></g>
      </svg>
      <div id="tt-word">era<div id="tt-ai">AI</div></div>
    </div>
    <div id="tt-flash"></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const TEASE = sceneMode() === "teaser";
        const T = (x) => (TEASE ? 0.15 + (x - 0.55) * 0.665 : x); const D = (d) => (TEASE ? d * 0.665 : d);
        const tl = gsap.timeline({ paused: true });
        // silence, then one orange playhead line draws across the frame
                tl.set(["#tt-line", "#tt-head"], { opacity: 1 }, T(0.55));
        tl.fromTo("#tt-line", { scaleX: 0 }, { scaleX: 1, duration: D(0.5), ease: "power2.inOut" }, T(0.55));
        tl.fromTo("#tt-head", { x: 0 }, { x: W, duration: D(0.5), ease: "power2.inOut" }, T(0.55));
        tl.to("#tt-head", { opacity: 0, duration: 0.1 }, T(1.02));
        tl.to("#tt-glow", { opacity: 1, duration: D(0.8) }, T(0.8));
        splitWords("#tt-a"); tl.set("#tt-a", { opacity: 1 }, T(0.94));
        rise(tl, "#tt-a", T(0.95), { stagger: TEASE ? 0.04 : 0.07, dur: D(0.5) });
        tl.fromTo("#tt-b", { opacity: 0, y: -30 * P, filter: "blur(" + 10 * P + "px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: D(0.55), ease: "expo.out" }, TEASE ? T(0.95) + 0.2 : T(1.75));
        // the line folds into the ERA playhead and the mark ignites
        tl.to(["#tt-a", "#tt-b"], { opacity: 0, y: 0, filter: "blur(" + 8 * P + "px)", duration: D(0.2), ease: "power2.in" }, T(2.25));
        tl.to("#tt-line", { scaleX: 0.0, x: W * 0.5, duration: D(0.22), ease: "power3.in" }, T(2.25));
        tl.set("#tt-logo", { opacity: 1 }, T(2.38));
        tl.fromTo("#tt-stk", { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: D(0.25), ease: "back.out(2.5)" }, T(2.38));
        qa(".tt-bar").forEach((b, k) => tl.fromTo(b, { scaleX: 0, transformOrigin: "10px 50%" }, { scaleX: 1, duration: D(0.28), ease: "expo.out" }, T(2.42) + k * 0.04));
        tl.fromTo("#tt-word", { opacity: 0, x: -40 * P, filter: "blur(" + 10 * P + "px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: D(0.3), ease: "expo.out" }, T(2.5));
        tl.fromTo("#tt-ai", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: D(0.22), ease: "back.out(3)" }, T(2.62));
        tl.fromTo("#tt-logo", { scale: 0.94, filter: "drop-shadow(0 0 0px rgba(255,90,31,0))" }, { scale: 1.04, filter: "drop-shadow(0 0 " + 40 * P + "px rgba(255,90,31,0.75))", duration: D(0.5), ease: "power2.out" }, T(2.4));
        tl.fromTo("#tt-flash", { opacity: 0 }, { opacity: 0.9, duration: D(0.1), ease: "power2.in" }, T(2.9));
        window.__timelines["t-turn"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
