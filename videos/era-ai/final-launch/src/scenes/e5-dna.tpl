<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e5-dna { background: #000; }
    #e5-edit { position: absolute; inset: 0; clip-path: inset(0 100% 0 0); }
    #e5-raw-tag { left: calc(84 * var(--p)); top: calc(76 * var(--p)); }
    #e5-helix { position: absolute; top: 0; bottom: 0; left: 0; width: calc(260 * var(--p)); margin-left: calc(-130 * var(--p)); opacity: 0; }
    #e5-helix svg { width: 100%; height: 100%; overflow: visible; }
    #e5-glow { position: absolute; top: 0; bottom: 0; left: 0; width: calc(180 * var(--p)); margin-left: calc(-90 * var(--p)); background: linear-gradient(90deg, rgba(255,90,31,0), rgba(255,90,31,0.35), rgba(255,90,31,0)); opacity: 0; }
    #e5-panel { position: absolute; right: calc(84 * var(--p)); top: calc(76 * var(--p)); width: calc(500 * var(--p)); border-radius: calc(20 * var(--p)); padding: calc(24 * var(--p)) calc(26 * var(--p));
      background: rgba(14,13,11,0.86); border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 calc(24 * var(--p)) calc(60 * var(--p)) rgba(0,0,0,0.5); }
    #e5-panel .hd { display: flex; align-items: center; justify-content: space-between; font-family: "JetBrains Mono", monospace; font-size: calc(15 * var(--p)); letter-spacing: 0.16em; color: #FFB596; margin-bottom: calc(16 * var(--p)); }
    #e5-panel .hd b { color: #8f8a80; font-weight: 400; }
    #e5-panel .rw { display: flex; align-items: center; justify-content: space-between; padding: calc(11 * var(--p)) 0; border-top: 1px solid rgba(255,255,255,0.08); font-family: "JetBrains Mono", monospace; font-size: calc(15 * var(--p)); letter-spacing: 0.12em; color: #A9A397; }
    #e5-panel .rw span { color: #F3F0E8; font-family: "Inter", sans-serif; letter-spacing: 0; font-size: calc(19 * var(--p)); font-weight: 600; }
    #e5-panel .sw { display: flex; gap: calc(6 * var(--p)); }
    #e5-panel .sw i { display: block; width: calc(26 * var(--p)); height: calc(26 * var(--p)); border-radius: calc(7 * var(--p)); border: 1px solid rgba(255,255,255,0.15); }
    #e5-capw { position: absolute; left: 0; right: 0; top: 62%; display: flex; justify-content: center; gap: calc(18 * var(--p)); }
    #e5-capw .cw { font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: calc(80 * var(--p)); letter-spacing: -0.03em; line-height: 1; color: #fff; text-transform: uppercase; text-shadow: 0 calc(6 * var(--p)) 0 rgba(0,0,0,0.35), 0 calc(10 * var(--p)) calc(30 * var(--p)) rgba(0,0,0,0.5); }
    #e5-capw .hl { color: #12110F; background: #FF5A1F; padding: calc(4 * var(--p)) calc(16 * var(--p)) calc(8 * var(--p)); border-radius: calc(14 * var(--p)); text-shadow: none; }
    #e5-tag .mono { color: #FFB596; }
    @container (aspect-ratio < 0.8) { #e5-panel { right: auto; left: calc(50cqw - 250 * var(--p)); top: 48.5cqh; } #e5-capw { top: 31%; } #e5-raw-tag { top: calc(470 * var(--p)); left: calc(40 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #e5-panel { top: calc(200 * var(--p)); right: calc(40 * var(--p)); width: calc(440 * var(--p)); } #e5-capw { top: 66%; } #e5-raw-tag { top: calc(200 * var(--p)); left: calc(40 * var(--p)); } }
  </style>

  <div id="e5-dna" data-composition-id="e5-dna" data-width="1920" data-height="1080">
    <video id="e5-v1" class="clip full" src="assets/footage/e5-club-raw.mp4" muted playsinline data-start="0" data-duration="1.4" data-media-start="0" data-track-index="0"></video>
    <div id="e5-edit">
      <video id="e5-v2" class="clip full" src="assets/footage/e5-club-ember.mp4" muted playsinline data-start="0.75" data-duration="1.45" data-media-start="0.75" data-track-index="1"></video>
      <video id="e5-v3" class="clip full" src="assets/footage/e5-dj-ember.mp4" muted playsinline data-start="2.2" data-duration="1.3" data-media-start="0.4" data-track-index="2"></video>
    </div>
    <div id="e5-glow"></div>
    <div id="e5-helix"><svg id="e5-hx" viewBox="0 0 260 1080" preserveAspectRatio="none"></svg></div>
    <div class="chip" id="e5-raw-tag"><i style="background:#9a958c;box-shadow:none"></i>RAW · NO LOOK</div>
    <div id="e5-capw"><div class="cw" id="e5-k1">the drop</div><div class="cw hl" id="e5-k2">hits.</div></div>
    <div class="scrim-t" id="e5-scrim"></div>
    <div class="tagl shadow" id="e5-tag"><span class="mono">STYLE DNA · LEARNED FROM YOUR EDITS</span><span class="disp" id="e5-t1">Your style has </span><span class="serif" id="e5-t2">DNA.</span></div>
    <div id="e5-panel">
      <div class="hd">STYLE DNA <b>✓ APPLIED</b></div>
      <div class="rw">PALETTE <div class="sw"><i style="background:#FF5A1F"></i><i style="background:#B8340A"></i><i style="background:#FFB596"></i><i style="background:#12110F"></i><i style="background:#F3F0E8"></i></div></div>
      <div class="rw">LOOK <span>Ember</span></div>
      <div class="rw">CAPTIONS <span>Bold pop</span></div>
      <div class="rw">PACING <span>On the beat</span></div>
      <div class="rw">MOTION <span>Snap + speed ramp</span></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // build the double helix: two strands + palette rungs
        const sv = q("#e5-hx"); const NS = "http://www.w3.org/2000/svg"; const cols = ["#FF5A1F", "#FFB596", "#B8340A", "#F3F0E8", "#FF8A55"];
        let pa = "", pb = "";
        for (let y = 0; y <= 1080; y += 12) { const a = 130 + 95 * Math.sin(y / 70), b = 130 - 95 * Math.sin(y / 70); pa += (y ? "L" : "M") + a.toFixed(1) + " " + y; pb += (y ? "L" : "M") + b.toFixed(1) + " " + y; }
        for (let k = 0, y = 18; y < 1080; y += 36, k++) { const a = 130 + 95 * Math.sin(y / 70), b = 130 - 95 * Math.sin(y / 70); const l = document.createElementNS(NS, "line");
          l.setAttribute("x1", a); l.setAttribute("x2", b); l.setAttribute("y1", y); l.setAttribute("y2", y); l.setAttribute("stroke", cols[k % cols.length]); l.setAttribute("stroke-width", 7); l.setAttribute("stroke-linecap", "round"); l.setAttribute("opacity", 0.9); sv.appendChild(l); }
        [pa, pb].forEach((d, k) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", k ? "#FFC2A6" : "#FF5A1F"); p.setAttribute("stroke-width", 6); sv.appendChild(p); });
        tl.fromTo("#e5-raw-tag", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.05);
        tl.to("#e5-raw-tag", { opacity: 0, duration: 0.12 }, 0.75);
        // ENTER 0.78: the helix scans across and the look follows it
        tl.set(["#e5-helix", "#e5-glow"], { opacity: 1 }, 0.78);
        tl.fromTo(["#e5-helix", "#e5-glow"], { x: -0.05 * W }, { x: 1.08 * W, duration: 0.8, ease: "power2.inOut" }, 0.78);
        tl.fromTo("#e5-edit", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 -10% 0 0)", duration: 0.8, ease: "power2.inOut" }, 0.78);
        tl.to(["#e5-helix", "#e5-glow"], { opacity: 0, duration: 0.1 }, 1.55);
        // the DNA readout
        tl.fromTo("#e5-panel", { opacity: 0, y: 20 * P, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "expo.out" }, 1.15);
        qa("#e5-panel .rw").forEach((r, k) => tl.fromTo(r, { opacity: 0, x: 16 * P }, { opacity: 1, x: 0, duration: 0.25, ease: "expo.out" }, 1.3 + k * 0.08));
        qa("#e5-panel .sw i").forEach((r, k) => tl.fromTo(r, { scale: 0 }, { scale: 1, duration: 0.2, ease: "back.out(3)" }, 1.38 + k * 0.04));
        // same captions, same look on the next clip
        tl.fromTo("#e5-k1", { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(3)" }, 2.3);
        tl.fromTo("#e5-k2", { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(3)" }, 2.5);
        tl.fromTo("#e5-scrim", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.0);
        tl.fromTo("#e5-tag .mono", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.0);
        splitWords("#e5-t1"); rise(tl, "#e5-t1", 1.0, { stagger: 0.07 });
        tl.fromTo("#e5-t2", { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: "expo.out" }, 1.32);
        tl.to("#e5-dna", { x: -0.12 * W, filter: "blur(" + 14 * P + "px)", duration: 0.16, ease: "power3.in" }, 3.34);
        window.__timelines["e5-dna"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
