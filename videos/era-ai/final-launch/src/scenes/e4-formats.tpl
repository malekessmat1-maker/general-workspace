<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e4-formats { background: #0E0D0B; }
    #e4-bgg { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 60% at 50% 45%, rgba(255,90,31,0.12), rgba(0,0,0,0) 70%), #0E0D0B; }
    #e4-grid { position: absolute; inset: 0; opacity: 0.5; background-image: linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px); background-size: calc(60 * var(--p)) calc(60 * var(--p)); }
    #e4-main { position: absolute; inset: 0; }
    #e4-raw-tag { left: calc(84 * var(--p)); top: calc(76 * var(--p)); }
    .e4-fr { position: absolute; overflow: hidden; border-radius: calc(22 * var(--p)); box-shadow: 0 calc(24 * var(--p)) calc(70 * var(--p)) rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.12); background: #000; }
    .e4-fr video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .e4-lb { position: absolute; font-family: "JetBrains Mono", monospace; font-size: calc(18 * var(--p)); letter-spacing: 0.14em; color: #F3F0E8; text-align: center; white-space: nowrap; }
    .e4-lb b { color: #FF5A1F; font-weight: 600; }
    #e4-ui { position: absolute; }
    #e4-ui .ic { position: absolute; right: 6%; width: 13%; aspect-ratio: 1; border-radius: 50%; background: rgba(255,255,255,0.92); }
    #e4-ui .hd { position: absolute; left: 7%; bottom: 7%; font-family: "Inter", sans-serif; font-weight: 700; font-size: calc(19 * var(--p)); color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.6); }
    #e4-ui .cap { position: absolute; left: 0; right: 0; top: 52%; display: flex; flex-direction: column; align-items: center; gap: calc(6 * var(--p)); }
    #e4-ui .cw { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(46 * var(--p)); line-height: 1; letter-spacing: -0.03em; color: #fff; text-transform: uppercase; text-shadow: 0 calc(4 * var(--p)) 0 rgba(0,0,0,0.45), 0 calc(8 * var(--p)) calc(24 * var(--p)) rgba(0,0,0,0.5); }
    #e4-ui .cw.hl { color: #12110F; background: #FF5A1F; padding: calc(2 * var(--p)) calc(12 * var(--p)) calc(6 * var(--p)); border-radius: calc(10 * var(--p)); text-shadow: none; }
    #e4-tag .mono { color: #FFB596; }
  </style>

  <div id="e4-formats" data-composition-id="e4-formats" data-width="1920" data-height="1080">
    <div id="e4-bgg"></div><div id="e4-grid"></div>
    <div class="e4-fr" id="e4-f169"><video id="e4-vy" class="clip" src="assets/footage/e4-youtube.mp4" muted playsinline data-start="2.2" data-duration="1.3" data-media-start="0.6" data-track-index="2"></video></div>
    <div class="e4-fr" id="e4-f11"><video id="e4-vs" class="clip" src="assets/footage/e4-cook.mp4" muted playsinline data-start="2.2" data-duration="1.3" data-media-start="1.6" data-track-index="3"></video></div>
    <div id="e4-main"><video id="e4-vc" class="clip full" src="assets/footage/e4-cook.mp4" muted playsinline data-start="0" data-duration="3.5" data-media-start="0" data-track-index="1"></video></div>
    <div id="e4-ui"><i class="ic" style="top:44%"></i><i class="ic" style="top:56%"></i><i class="ic" style="top:68%"></i><div class="hd">@yourkitchen</div>
      <div class="cap"><div class="cw" id="e4-w1">3-minute</div><div class="cw" id="e4-w2">stir fry</div><div class="cw hl" id="e4-w3">that slaps</div></div></div>
    <div class="e4-lb" id="e4-l1"><b>16:9</b> · YOUTUBE</div>
    <div class="e4-lb" id="e4-l2"><b>9:16</b> · TIKTOK · REELS</div>
    <div class="e4-lb" id="e4-l3"><b>1:1</b> · FEED</div>
    <div class="chip" id="e4-raw-tag"><i style="background:#9a958c;box-shadow:none"></i>16:9 MASTER</div>
    <div class="tagl shadow" id="e4-tag"><span class="mono">EXPORTS IN 16:9 · 9:16 · 1:1</span><span class="disp" id="e4-t1">Every format, </span><span class="serif" id="e4-t2">from one edit.</span></div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        const px = (v) => v * P;
        // target rects per format (x, y, w, h)
        let phone, r169, r11, gap = px(54);
        if (WIDE) {
          const hP = px(600), wP = hP * 9 / 16, w1 = px(640), h1 = w1 * 9 / 16, s = px(420);
          const total = w1 + wP + s + 2 * gap, x0 = (W - total) / 2, cy = px(520);
          r169 = [x0, cy - h1 / 2, w1, h1]; phone = [x0 + w1 + gap, cy - hP / 2, wP, hP]; r11 = [x0 + w1 + gap + wP + gap, cy - s / 2, s, s];
        } else if (VERT) {
          const w1 = px(680), h1 = w1 * 9 / 16; r169 = [(W - w1) / 2, H * 0.225, w1, h1];
          const hP = px(380), wP = hP * 9 / 16, s = px(300), y2 = r169[1] + h1 + px(60), tot = wP + s + gap, x0 = (W - tot) / 2;
          phone = [x0, y2, wP, hP]; r11 = [x0 + wP + gap, y2 + (hP - s) / 2, s, s];
        } else {
          const hP = px(470), wP = hP * 9 / 16, w1 = px(400), h1 = w1 * 9 / 16, s = px(300), g = px(34);
          const total = w1 + wP + s + 2 * g, x0 = (W - total) / 2, cy = px(560);
          r169 = [x0, cy - h1 / 2, w1, h1]; phone = [x0 + w1 + g, cy - hP / 2, wP, hP]; r11 = [x0 + w1 + g + wP + g, cy - s / 2, s, s];
        }
        // the morphing 9:16 window: first centred and tall, then into its slot in the trio
        const pc = (() => { const hh = VERT ? H * 0.44 : SQ ? H * 0.66 : H * 0.74, ww = hh * 9 / 16; return [(W - ww) / 2, VERT ? H * 0.225 : SQ ? H * 0.165 : (H - hh) / 2 - px(40), ww, hh]; })();
        const ins = (r, rad) => `inset(${r[1]}px ${W - r[0] - r[2]}px ${H - r[1] - r[3]}px ${r[0]}px round ${rad}px)`;
        const place = (sel, r) => { const e = q(sel); e.style.left = r[0] + "px"; e.style.top = r[1] + "px"; e.style.width = r[2] + "px"; e.style.height = r[3] + "px"; };
        place("#e4-f169", r169); place("#e4-f11", r11);
        const lbl = (sel, r) => { const e = q(sel); e.style.left = r[0] - px(60) + "px"; e.style.width = r[2] + px(120) + "px"; e.style.top = r[1] + r[3] + px(20) + "px"; };
        lbl("#e4-l1", r169); lbl("#e4-l2", phone); lbl("#e4-l3", r11);
        const ui = q("#e4-ui");
        ui.style.left = pc[0] + "px"; ui.style.top = pc[1] + "px"; ui.style.width = pc[2] + "px"; ui.style.height = pc[3] + "px"; ui.style.transformOrigin = "0 0";
        const r0 = WIDE ? [0, 0, W, H] : [0, (H - W * 9 / 16) / 2, W, W * 9 / 16];
        tl.set("#e4-main", { clipPath: ins(r0, 0) }, 0);
        tl.fromTo("#e4-raw-tag", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.05);
        tl.to("#e4-raw-tag", { opacity: 0, duration: 0.12 }, 1.0);
        // ENTER (1.05): 16:9 collapses into a 9:16 phone
        tl.fromTo("#e4-main", { clipPath: ins(r0, 0) }, { clipPath: ins(pc, px(36)), duration: 0.45, ease: "expo.inOut", immediateRender: false }, 1.05);
        tl.fromTo("#e4-ui", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 1.45);
        [["#e4-w1", 1.5], ["#e4-w2", 1.66], ["#e4-w3", 1.82]].forEach(([id, t]) => tl.fromTo(id, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(3)" }, t));
        // then the trio: 16:9 + 9:16 + 1:1 from the same edit
        tl.to("#e4-main", { clipPath: ins(phone, px(26)), duration: 0.45, ease: "expo.inOut" }, 2.15);
        tl.fromTo(ui, { x: 0, y: 0, scale: 1 }, { x: phone[0] - pc[0], y: phone[1] - pc[1], scale: phone[3] / pc[3], duration: 0.45, ease: "expo.inOut" }, 2.15);
        tl.fromTo("#e4-f169", { opacity: 0, x: -px(60), scale: 0.9 }, { opacity: 1, x: 0, scale: 1, duration: 0.4, ease: "expo.out" }, 2.25);
        tl.fromTo("#e4-f11", { opacity: 0, x: px(60), scale: 0.9 }, { opacity: 1, x: 0, scale: 1, duration: 0.4, ease: "expo.out" }, 2.32);
        ["#e4-l1", "#e4-l2", "#e4-l3"].forEach((id, k) => tl.fromTo(id, { opacity: 0, y: px(10) }, { opacity: 1, y: 0, duration: 0.3 }, 2.45 + k * 0.06));
        splitWords("#e4-t1");
        tl.fromTo("#e4-tag .mono", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.2);
        rise(tl, "#e4-t1", 1.2, { stagger: 0.07 });
        tl.fromTo("#e4-t2", { opacity: 0, y: px(26) }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, 1.45);
        tl.to("#e4-formats", { x: -0.12 * W, filter: "blur(" + px(14) + "px)", duration: 0.16, ease: "power3.in" }, 3.34);
        window.__timelines["e4-formats"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
