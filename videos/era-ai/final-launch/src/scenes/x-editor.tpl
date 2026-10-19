<!doctype html>
<html data-composition-variables='[{"id":"mode","type":"enum","label":"Mode","default":"hero","options":[{"value":"hero","label":"Hero"},{"value":"teaser","label":"Teaser"}]}]'><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #x-editor { background: #050404; perspective: calc(2400 * var(--p)); }
    #xe-ui { position: absolute; inset: 0; background: #12110F; transform-origin: 0 0; display: grid; grid-template-columns: calc(540 * var(--p)) minmax(0, 1fr); grid-template-rows: calc(68 * var(--p)) 1fr calc(330 * var(--p));
      grid-template-areas: "top top" "side view" "tl tl"; }
    #xe-flipw { position: absolute; inset: 0; transform-style: preserve-3d; }
    #xe-top { grid-area: top; display: flex; align-items: center; gap: calc(18 * var(--p)); padding: 0 calc(28 * var(--p)); border-bottom: 1px solid rgba(255,255,255,0.08); background: #0E0D0B; }
    #xe-top svg { width: calc(38 * var(--p)); height: calc(32 * var(--p)); flex: none; }
    #xe-top .wm { font-family: "Bricolage Grotesque", sans-serif; font-weight: 700; font-size: calc(34 * var(--p)); letter-spacing: -0.04em; color: #F3F0E8; position: relative; margin-right: calc(30 * var(--p)); line-height: 1; }
    #xe-top .wm sup { position: absolute; right: calc(-24 * var(--p)); top: calc(-2 * var(--p)); font-family: "Inter", sans-serif; font-size: calc(12 * var(--p)); font-weight: 700; color: #FF5A1F; }
    #xe-top .pj { font-family: "Inter", sans-serif; font-size: calc(19 * var(--p)); color: #A9A397; white-space: nowrap; }
    #xe-top .pj b { color: #F3F0E8; font-weight: 600; }
    #xe-top .sp { flex: 1; }
    #xe-ok { height: calc(40 * var(--p)); padding: 0 calc(18 * var(--p)); border-radius: 999px; display: flex; align-items: center; gap: calc(8 * var(--p)); background: rgba(255,90,31,0.16); border: 1px solid rgba(255,90,31,0.6); color: #FFC7AD;
      font-family: "JetBrains Mono", monospace; font-size: calc(16 * var(--p)); letter-spacing: 0.1em; white-space: nowrap; }
    #xe-exp { height: calc(40 * var(--p)); padding: 0 calc(20 * var(--p)); border-radius: 999px; display: flex; align-items: center; background: #F3F0E8; color: #12110F; font-family: "Inter", sans-serif; font-weight: 700; font-size: calc(17 * var(--p)); white-space: nowrap; }
    #xe-side { grid-area: side; border-right: 1px solid rgba(255,255,255,0.08); padding: calc(26 * var(--p)) calc(26 * var(--p)); display: flex; flex-direction: column; gap: calc(16 * var(--p)); overflow: hidden; }
    #xe-side .h { font-family: "JetBrains Mono", monospace; font-size: calc(16 * var(--p)); letter-spacing: 0.18em; color: #8f8a80; }
    #xe-side .ub { background: #F3F0E8; color: #12110F; border-radius: calc(18 * var(--p)); border-bottom-right-radius: calc(5 * var(--p)); padding: calc(16 * var(--p)) calc(18 * var(--p)); font-family: "Inter", sans-serif; font-weight: 600; font-size: calc(27 * var(--p)); line-height: 1.3; }
    #xe-side .st { display: flex; flex-direction: column; gap: calc(11 * var(--p)); }
    #xe-side .st div { display: flex; align-items: flex-start; gap: calc(10 * var(--p)); font-family: "Inter", sans-serif; font-size: calc(20 * var(--p)); line-height: 1.3; color: #D8D2C6; }
    #xe-side .st div b { flex: none; width: calc(20 * var(--p)); height: calc(20 * var(--p)); border-radius: 50%; background: #FF5A1F; color: #12110F; font-size: calc(13 * var(--p)); display: flex; align-items: center; justify-content: center; font-weight: 800; margin-top: calc(1 * var(--p)); }
    #xe-view { grid-area: view; position: relative; display: flex; align-items: center; justify-content: center; padding: calc(22 * var(--p)); }
    #xe-vbox { position: relative; overflow: hidden; border-radius: calc(10 * var(--p)); background: #000; box-shadow: 0 0 0 1px rgba(255,255,255,0.1); }
    #xe-vbox .vg { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: #000; }
    #xe-vbox .vg .g43 { position: relative; height: 100%; aspect-ratio: 4 / 3; overflow: hidden; }
    #xe-cap { position: absolute; left: 0; right: 0; bottom: 9%; display: flex; justify-content: center; gap: 0.25em; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; letter-spacing: -0.03em; color: #fff; text-shadow: 0 0.06em 0.25em rgba(0,0,0,0.7); }
    #xe-cap em { font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; color: #12110F; background: #FF5A1F; padding: 0 0.22em 0.04em; border-radius: 0.14em; letter-spacing: -0.01em; text-shadow: none; }
    #xe-tc { position: absolute; left: 0; right: 0; bottom: calc(-2 * var(--p)); text-align: center; font-family: "JetBrains Mono", monospace; font-size: calc(15 * var(--p)); color: #8f8a80; }
    #xe-tl { grid-area: tl; position: relative; border-top: 1px solid rgba(255,255,255,0.08); background: #0E0D0B; padding: calc(16 * var(--p)) calc(24 * var(--p)) calc(18 * var(--p)) calc(24 * var(--p)); }
    #xe-tl .rul { position: relative; height: calc(30 * var(--p)); margin-left: calc(66 * var(--p)); font-family: "JetBrains Mono", monospace; font-size: calc(13 * var(--p)); color: #9a958b; }
    #xe-tl .rul span { position: absolute; top: 0; }
    #xe-tl .row { position: relative; display: flex; align-items: center; gap: calc(10 * var(--p)); margin-top: calc(10 * var(--p)); }
    #xe-tl .row .lb { width: calc(56 * var(--p)); flex: none; font-family: "JetBrains Mono", monospace; font-size: calc(14 * var(--p)); color: #8f8a80; }
    #xe-tl .trk { position: relative; flex: 1; min-width: 0; height: 100%; border-radius: calc(8 * var(--p)); overflow: hidden; display: flex; gap: calc(3 * var(--p)); }
    #xe-tl .v2 { height: calc(40 * var(--p)); } #xe-tl .v1 { height: calc(92 * var(--p)); } #xe-tl .a1 { height: calc(66 * var(--p)); }
    #xe-tl .v2 .trk i { display: block; height: 100%; border-radius: calc(6 * var(--p)); font-style: normal; font-family: "JetBrains Mono", monospace; font-size: calc(12 * var(--p)); color: #12110F; padding: calc(10 * var(--p)) calc(8 * var(--p)); white-space: nowrap; overflow: hidden; min-width: 0; }
    #xe-tl .v1 .trk img { flex: 1; min-width: 0; height: 100%; object-fit: cover; border-radius: calc(5 * var(--p)); }
    #xe-tl .a1 .trk { background: rgba(255,90,31,0.12); }
    #xe-tl .a1 .trk img { width: 100%; height: 100%; object-fit: fill; opacity: 0.85; }
    #xe-ph { position: absolute; top: calc(10 * var(--p)); bottom: calc(10 * var(--p)); width: calc(3 * var(--p)); background: #FF5A1F; box-shadow: 0 0 calc(12 * var(--p)) #FF5A1F; }
    #xe-ph::before { content: ""; position: absolute; left: calc(-9 * var(--p)); top: calc(-4 * var(--p)); width: calc(21 * var(--p)); height: calc(14 * var(--p)); background: #FF5A1F; clip-path: polygon(0 0, 100% 0, 50% 100%); }
    #xe-ps { display: none; }
    #xe-dim { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(5,4,4,0.25) 0%, rgba(5,4,4,0.86) 24%, rgba(5,4,4,0.86) 48%, rgba(5,4,4,0.25) 60%, rgba(5,4,4,0.1) 100%); opacity: 0; }
    @container (aspect-ratio < 0.8) { #xe-dim { background: linear-gradient(to bottom, rgba(5,4,4,0.3) 0%, rgba(5,4,4,0.86) 10%, rgba(5,4,4,0.86) 32%, rgba(5,4,4,0.2) 40%, rgba(5,4,4,0.1) 100%); } }
    #xe-hits { position: absolute; left: 0; right: 0; top: 0; height: 72%; display: flex; align-items: center; justify-content: center; }
    #xe-hits .h { position: absolute; left: 5cqw; right: 5cqw; text-align: center; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; letter-spacing: -0.05em; line-height: 0.95; color: #F7F4EE; opacity: 0; }
    #xe-hits .h1 { font-size: calc(150 * var(--p)); } #xe-hits .h2 { font-size: calc(200 * var(--p)); } #xe-hits .h3 { font-size: calc(190 * var(--p)); }
    #xe-hits .h3 em { font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; color: #FF5A1F; letter-spacing: -0.01em; font-size: 1.22em; }
    @container (aspect-ratio < 0.8) {
      #xe-ui { grid-template-columns: minmax(0, 1fr); grid-template-rows: calc(68 * var(--p)) calc(660 * var(--p)) 1fr calc(420 * var(--p)) 18cqh; grid-template-areas: "top" "view" "side" "tl" "."; }
      #xe-top .pj { display: none; }
      #xe-side { border-right: 0; padding: calc(10 * var(--p)) calc(40 * var(--p)); }
      #xe-side .ub { font-size: calc(26 * var(--p)); } #xe-side .st div { font-size: calc(21 * var(--p)); }
      #xe-hits { height: 44%; } #xe-hits .h1 { font-size: calc(128 * var(--p)); } #xe-hits .h2 { font-size: calc(170 * var(--p)); } #xe-hits .h3 { font-size: calc(150 * var(--p)); }
    }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) {
      #xe-ui { grid-template-columns: minmax(0, 1fr); grid-template-rows: calc(68 * var(--p)) 1fr calc(66 * var(--p)) calc(300 * var(--p)); grid-template-areas: "top" "view" "ps" "tl"; }
      #xe-side { display: none; } #xe-top .pj { display: none; }
      #xe-ps { grid-area: ps; display: flex; align-items: center; gap: calc(12 * var(--p)); padding: 0 calc(30 * var(--p)); font-family: "Inter", sans-serif; font-weight: 600; font-size: calc(22 * var(--p)); color: #F3F0E8; white-space: nowrap; }
      #xe-ps b { color: #FF5A1F; font-family: "JetBrains Mono", monospace; font-size: calc(15 * var(--p)); letter-spacing: 0.14em; font-weight: 500; }
      #xe-hits .h1 { font-size: calc(118 * var(--p)); } #xe-hits .h2 { font-size: calc(150 * var(--p)); } #xe-hits .h3 { font-size: calc(140 * var(--p)); }
    }
  </style>

  <div id="x-editor" data-composition-id="x-editor" data-width="1920" data-height="1080">
    <div id="xe-flipw">
      <div id="xe-ui">
        <div id="xe-top">
          <svg viewBox="0 0 240 200"><rect x="10" y="30" width="150" height="34" rx="17" fill="#F3F0E8" /><rect x="10" y="83" width="110" height="34" rx="17" fill="#F3F0E8" /><rect x="10" y="136" width="150" height="34" rx="17" fill="#F3F0E8" /><rect x="176" y="26" width="12" height="168" rx="6" fill="#FF5A1F" /><polygon points="160,6 204,6 186,32 178,32" fill="#FF5A1F" /></svg>
          <div class="wm">era<sup>AI</sup></div>
          <div class="pj"><b>130 Years of the Edit</b> · launch film · 00:01:00:00</div>
          <div class="sp"></div>
          <div id="xe-ok">✓ EDITED BY ERA</div>
          <div id="xe-exp">Export 4K</div>
        </div>
        <div id="xe-side">
          <div class="h">AI DIRECTOR</div>
          <div class="ub">Make a film about 130 years of editing. End it with us.</div>
          <div class="h">ERA</div>
          <div class="st">
            <div><b>✓</b>Opened on the 1888 Roundhay Garden Scene</div>
            <div><b>✓</b>Cut 130 years of editing on the beat</div>
            <div><b>✓</b>Captions, grade and motion on every shot</div>
            <div><b>✓</b>Built 16:9, 9:16 and 1:1 cuts</div>
            <div><b>✓</b>Scored it and ended it with us</div>
          </div>
        </div>
        <div id="xe-view">
          <div id="xe-vbox">
            <div class="vg"><div class="g43"><video id="xe-v" class="clip full" src="assets/footage/h0-roundhay.mp4" muted playsinline data-start="0" data-duration="5" data-media-start="0.5" data-playback-rate="0.55" data-track-index="0"></video></div></div>
            <div id="xe-cap"><span>the first</span><em>moment.</em></div>
          </div>
        </div>
        <div id="xe-ps"><b>PROMPT</b>Make a film about 130 years of editing. End it with us.</div>
        <div id="xe-tl">
          <div class="rul"><span style="left:0%">00:00</span><span style="left:16.6%">00:10</span><span style="left:33.3%">00:20</span><span style="left:50%">00:30</span><span style="left:66.6%">00:40</span><span style="left:83.3%">00:50</span></div>
          <div class="row v2"><div class="lb">V2</div><div class="trk"><i style="flex:3;background:#E9DCC4">1888</i><i style="flex:4;background:#BFB6A6">CUT · TAPE · NOW</i><i style="flex:3;background:#9AA6B8">FOREVER</i><i style="flex:1.2;background:#3A3731;color:#F3F0E8">TURN</i><i style="flex:8;background:#FF5A1F">CAPTIONS · CINEMATIC · POP · 9:16 · DNA · ASK</i><i style="flex:2;background:#FF8A55">WALL</i><i style="flex:2.5;background:#B8340A;color:#F3F0E8">TWIST</i><i style="flex:2;background:#F3F0E8">END</i></div></div>
          <div class="row v1"><div class="lb">V1</div><div class="trk" id="xe-thumbs"></div></div>
          <div class="row a1"><div class="lb">A1</div><div class="trk"><img src="assets/twist/wave.png" alt="" /></div></div>
          <div id="xe-ph"></div>
        </div>
      </div>
      <div id="xe-dim"></div>
      <div id="xe-hits">
        <div class="h h1">130 years of editing.</div>
        <div class="h h2">One prompt.</div>
        <div class="h h3">Edited by <em>ERA.</em></div>
      </div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const TEASE = sceneMode() === "teaser"; const END = TEASE ? 2.0 : 5.0;
        const th = q("#xe-thumbs"); for (let k = 0; k < 16; k++) { const im = document.createElement("img"); im.src = "assets/twist/th" + String(k).padStart(2, "0") + ".jpg"; im.alt = ""; th.appendChild(im); }
        // size the viewer to the largest 16:9 box that fits its cell
        const cell = q("#xe-view"); const pad = 22 * P; const cw = cell.clientWidth - 2 * pad, ch = cell.clientHeight - 2 * pad;
        let vw = cw, vh = cw * 9 / 16; if (vh > ch) { vh = ch; vw = ch * 16 / 9; }
        const vb = q("#xe-vbox"); vb.style.width = vw + "px"; vb.style.height = vh + "px"; q("#xe-cap").style.fontSize = vh * 0.085 + "px";
        const tl = gsap.timeline({ paused: true });
        // pull back: start with the viewer filling the frame (where the rewind landed) and reveal the editor around it
        const r = vb.getBoundingClientRect(), rr = __root.getBoundingClientRect();
        const vx = r.left - rr.left, vy = r.top - rr.top; const S = Math.max(W / r.width, H / r.height) * 1.02;
        const tx = W / 2 - S * (vx + r.width / 2), ty = H / 2 - S * (vy + r.height / 2);
        const pb = TEASE ? 0.4 : 0.65;
        tl.fromTo("#xe-ui", { scale: S, x: tx, y: ty }, { scale: 1, x: 0, y: 0, duration: pb, ease: "expo.inOut" }, 0);
        tl.fromTo("#xe-cap", { opacity: 0, y: 10 * P }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, TEASE ? 0.3 : 0.5);
        tl.fromTo("#xe-ok", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(3)" }, TEASE ? 0.3 : 0.55);
        qa("#xe-side .st div").forEach((d, k) => tl.fromTo(d, { opacity: 0, x: -14 * P }, { opacity: 1, x: 0, duration: 0.2, ease: "expo.out" }, (TEASE ? 0.25 : 0.45) + k * 0.06));
        // playhead sweeps through this film's own timeline
        const trk = q("#xe-tl .v1 .trk"); const tr = trk.getBoundingClientRect(), tlr = q("#xe-tl").getBoundingClientRect();
        const x0 = tr.left - tlr.left, x1 = x0 + tr.width * 0.97;
        tl.fromTo("#xe-ph", { x: x0 }, { x: x1, duration: END, ease: "power1.inOut" }, 0);
        // giant type on the hits
        const hits = TEASE ? [[".h2", 0.0, 0.74], [".h3", 0.8, 1.74]] : [[".h1", 0.6, 1.75], [".h2", 1.9, 3.05], [".h3", 3.2, 4.74]];
        hits.forEach(([c, a, b], k) => {
          tl.fromTo("#xe-hits " + c, { opacity: 0, scale: 1.18, filter: "blur(" + 10 * P + "px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.22, ease: "expo.out" }, a);
          tl.to("#xe-hits " + c, { opacity: 0, duration: 0.12 }, b - 0.12);
        });
        tl.fromTo("#xe-dim", { opacity: 0 }, { opacity: 1, duration: 0.2 }, hits[0][1]);
        if (!TEASE) { tl.to("#xe-dim", { opacity: 0.35, duration: 0.15 }, 1.63); tl.to("#xe-dim", { opacity: 1, duration: 0.12 }, 1.9); tl.to("#xe-dim", { opacity: 0.35, duration: 0.15 }, 2.93); tl.to("#xe-dim", { opacity: 1, duration: 0.12 }, 3.2); }
        // flip to the cream end card
        tl.to("#xe-flipw", { rotationY: -90, duration: 0.25, ease: "power2.in" }, END - 0.25);
        window.__timelines["x-editor"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
