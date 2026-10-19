<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #h4-digital { background: #1b1c1f; }
    #h4-nlew { position: absolute; inset: 0; overflow: hidden; background: #1b1c1f; }
    #h4-cam { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
    #h4-nle { position: absolute; left: 0; top: 0; background: #202125; font-family: "Inter", sans-serif; }
    #h4-nle .ruler { position: absolute; left: 0; right: 0; top: 0; height: calc(34 * var(--p)); background: #2a2b30; border-bottom: 1px solid #3a3b42; }
    #h4-nle .tick { position: absolute; top: calc(6 * var(--p)); font-family: "JetBrains Mono", monospace; font-size: calc(11 * var(--p)); color: #8d909a; white-space: nowrap; }
    #h4-nle .tick::before { content: ""; position: absolute; left: 0; top: calc(16 * var(--p)); width: 1px; height: calc(12 * var(--p)); background: #6b6e78; }
    #h4-nle .trk { position: absolute; left: 0; right: 0; border-bottom: 1px solid #2c2d33; }
    #h4-nle .hd { position: absolute; left: 0; top: 0; bottom: 0; width: calc(92 * var(--p)); background: #26272c; border-right: 1px solid #3a3b42; font-family: "JetBrains Mono", monospace; font-size: calc(12 * var(--p)); color: #a9acb6; display: flex; align-items: center; padding-left: calc(10 * var(--p)); z-index: 2; }
    #h4-nle .cl { position: absolute; top: calc(2 * var(--p)); bottom: calc(2 * var(--p)); border-radius: calc(3 * var(--p)); overflow: hidden; font-size: calc(10 * var(--p)); color: rgba(255,255,255,0.75); padding: calc(3 * var(--p)) calc(5 * var(--p)); white-space: nowrap; border: 1px solid rgba(0,0,0,0.35); }
    #h4-nle .cl.a { background-image: repeating-linear-gradient(90deg, rgba(0,0,0,0.25) 0 1px, transparent 1px 3px); }
    #h4-ph { position: absolute; top: 0; bottom: 0; width: calc(2 * var(--p)); background: #ff4d4d; box-shadow: 0 0 calc(8 * var(--p)) rgba(255,77,77,0.7); z-index: 3; }
    #h4-render { position: absolute; left: 50%; top: 50%; width: calc(640 * var(--p)); height: calc(170 * var(--p)); margin-left: calc(-320 * var(--p)); margin-top: calc(-85 * var(--p)); border-radius: calc(12 * var(--p));
      background: #2b2c31; border: 1px solid #45464e; box-shadow: 0 calc(30 * var(--p)) calc(80 * var(--p)) rgba(0,0,0,0.6); padding: calc(28 * var(--p)) calc(32 * var(--p)); opacity: 0; }
    #h4-render .t1 { font-family: "Inter", sans-serif; font-weight: 600; font-size: calc(26 * var(--p)); color: #e9eaee; }
    #h4-render .bar { margin-top: calc(22 * var(--p)); height: calc(14 * var(--p)); border-radius: 99px; background: #3c3d44; overflow: hidden; }
    #h4-render .bar i { display: block; width: 3%; height: 100%; background: #6e8cff; }
    #h4-render .t2 { margin-top: calc(14 * var(--p)); font-family: "JetBrains Mono", monospace; font-size: calc(17 * var(--p)); color: #a9acb6; }
    #h4-type { position: absolute; left: 0; right: 0; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(6 * var(--p)); }
    #h4-plate { padding: calc(26 * var(--p)) calc(54 * var(--p)) calc(34 * var(--p)); border-radius: calc(26 * var(--p)); background: rgba(10,9,8,0.84); box-shadow: 0 calc(30 * var(--p)) calc(90 * var(--p)) rgba(0,0,0,0.6); text-align: center; }
    #h4-t1 { font-size: calc(96 * var(--p)); }
    #h4-t2 { opacity: 0; font-size: calc(230 * var(--p)); line-height: 0.85; margin-top: calc(4 * var(--p)); }
    #h4-line { position: absolute; left: 0; right: 0; top: 50%; height: calc(4 * var(--p)); margin-top: calc(-2 * var(--p)); background: #EAF2FF; box-shadow: 0 0 calc(30 * var(--p)) #9FC2FF; }
  </style>

  <div id="h4-digital" data-composition-id="h4-digital" data-width="1920" data-height="1080">
    <div id="h4-nlew"><div id="h4-cam"><div id="h4-nle"></div></div></div>
    <video id="h4-v1" class="clip full" src="assets/footage/h3-coder.mp4" muted playsinline data-start="2.1" data-duration="0.7" data-media-start="0.2" data-track-index="1"></video>
    <video id="h4-v2" class="clip full" src="assets/footage/h3-keys.mp4" muted playsinline data-start="2.8" data-duration="0.6" data-media-start="0.1" data-playback-rate="1.4" data-track-index="2"></video>
    <div id="h4-render"><div class="t1">Rendering sequence…</div><div class="bar"><i></i></div><div class="t2">3% · 4:12:09 remaining</div></div>
    <div id="h4-type"><div id="h4-plate"><div class="disp" id="h4-t1">Then we got…</div><div class="serif" id="h4-t2">this.</div></div></div>
    <div id="h4-line"></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // ---- the monstrous timeline (deterministic) ----
        const nle = q("#h4-nle"); const r = seeded(2026);
        const NW = Math.max(W, H) * 2.6, TH = 26 * P, NV = Math.ceil((H / 0.42) / TH * 0.62), NA = Math.ceil(NV * 0.38);
        const NH = 34 * P + (NV + NA) * TH;
        nle.style.width = NW + "px"; nle.style.height = NH + "px";
        const ruler = document.createElement("div"); ruler.className = "ruler"; nle.appendChild(ruler);
        for (let x = 92 * P, k = 0; x < NW; x += 140 * P, k++) { const t = document.createElement("div"); t.className = "tick"; t.style.left = x + "px";
          const s = k * 10; t.textContent = "00:" + String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); ruler.appendChild(t); }
        const VC = ["#5b6fb5", "#7a5bb5", "#4f8f8a", "#8a7c4f", "#5a8f5a", "#9a5b7a", "#5b8ab5", "#6a6f7c"], AC = ["#3f8f6a", "#4f7f5a", "#2f7f7a"];
        const names = ["IMG_4021.MOV", "B-roll_v7.mp4", "intro_FINAL.mov", "take_03.mp4", "drone_02.MP4", "interview_cam2.mov", "title_v12", "logo_anim.mov", "gfx_lower3rd", "IMG_7781.MOV", "export_final_FINAL2", "cutaway_11.mp4"];
        const anames = ["music_final2.wav", "VO_take4.wav", "sfx_whoosh.wav", "room_tone.wav", "interview_A.wav"];
        for (let i = 0; i < NV + NA; i++) {
          const aud = i >= NV; const tr = document.createElement("div"); tr.className = "trk"; tr.style.top = (34 * P + i * TH) + "px"; tr.style.height = TH + "px";
          const hd = document.createElement("div"); hd.className = "hd"; hd.textContent = aud ? "A" + (i - NV + 1) : "V" + (NV - i); tr.appendChild(hd);
          let x = 92 * P + r() * 60 * P;
          while (x < NW) { const w = (18 + r() * (aud ? 260 : 150)) * P; if (r() < 0.82) { const c = document.createElement("div"); c.className = "cl" + (aud ? " a" : "");
              c.style.left = x + "px"; c.style.width = w + "px"; c.style.background = aud ? AC[Math.floor(r() * AC.length)] : VC[Math.floor(r() * VC.length)];
              if (w > 70 * P) c.textContent = aud ? anames[Math.floor(r() * anames.length)] : names[Math.floor(r() * names.length)]; tr.appendChild(c); }
            x += w + r() * 14 * P; }
          nle.appendChild(tr);
        }
        const ph = document.createElement("div"); ph.id = "h4-ph"; ph.style.left = NW * 0.18 + "px"; nle.appendChild(ph);
        // ---- open from the CRT line ----
        tl.fromTo("#h4-nlew", { clipPath: "inset(50% 0% 50% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.22, ease: "expo.out" }, 0);
        tl.to("#h4-line", { opacity: 0, scaleX: 1.2, duration: 0.15 }, 0.05);
        // camera: from one cluttered corner out to the whole monster
        const z0 = 1.9, z1 = 0.62, z2 = 0.4;
        tl.fromTo("#h4-cam", { scale: z0, x: -NW * 0.12 * z0, y: -NH * 0.18 * z0 }, { scale: z1, x: -NW * 0.06 * z1, y: -NH * 0.04 * z1, duration: 2.05, ease: "power2.inOut" }, 0);
        tl.fromTo("#h4-ph", { x: 0 }, { x: NW * 0.5, duration: 4, ease: "none" }, 0);
        tl.set("#h4-cam", { scale: z2, x: -NW * 0.02 * z2, y: 0 }, 3.4);
        tl.to("#h4-cam", { scale: z2 * 0.88, duration: 0.6, ease: "none" }, 3.4);
        // render dialog stuck at 3%
        tl.fromTo("#h4-render", { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }, 3.45);
        // type
        splitWords("#h4-t1");
        tl.fromTo("#h4-plate", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.3, ease: "expo.out" }, 0.2);
        rise(tl, "#h4-t1", 0.25, { stagger: 0.08 });
        tl.fromTo("#h4-t2", { opacity: 0, scale: 2.2 }, { opacity: 1, scale: 1, duration: 0.25, ease: "expo.out" }, 1.05);
        const sh = seeded(4); for (let t = 1.1; t < 1.5; t += 1 / 24) tl.set("#h4-plate", { x: (sh() - 0.5) * 14 * P, y: (sh() - 0.5) * 10 * P }, t);
        tl.set("#h4-plate", { x: 0, y: 0 }, 1.5);
        tl.to("#h4-plate", { opacity: 0, scale: 0.96, duration: 0.18, ease: "power2.in" }, 1.9);
        window.__timelines["h4-digital"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
