#!/usr/bin/env python3
"""Writes the two ReLabel-style giant-word interstitials (s08, s11). Usage: python3 scripts/build_giants.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = r'''<!doctype html>
<html>
<head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
    @font-face { font-family: "Bricolage Grotesque"; src: url("assets/fonts/bricolage.woff2") format("woff2"); font-weight: 200 800; }
    @font-face { font-family: "Instrument Serif"; src: url("assets/fonts/instrument-serif-italic.woff2") format("woff2"); font-style: italic; font-weight: 400; }
    #ID { position: absolute; inset: 0; overflow: hidden; }
    #ID-bg { position: absolute; inset: 0; background: BG; }
    #ID-all { position: absolute; inset: 0; }
    .ID-row { position: absolute; left: 0; display: flex; gap: 70px; white-space: nowrap; font-family: "Bricolage Grotesque", sans-serif; font-weight: 800; letter-spacing: -0.05em; line-height: 1; }
    .ID-row span { display: block; }
    #ID-r1 { top: -40px; font-size: 250px; color: GHOST; }
    #ID-r3 { top: 840px; font-size: 250px; color: GHOST; }
    #ID-r2 { top: 300px; height: 440px; left: 0; right: 0; justify-content: center; align-items: center; gap: 40px; font-size: 260px; color: FG; }
    #ID-r2 em { display: block; font-family: "Instrument Serif", serif; font-style: italic; font-weight: 400; font-size: 300px; letter-spacing: -0.02em; color: ACC; }
  </style>
  <div id="ID" data-composition-id="CID" data-width="1920" data-height="1080">
    <div id="ID-bgl" class="clip" data-start="0" data-duration="1" data-track-index="0" style="position:absolute;inset:0;"><div id="ID-bg"></div></div>
    <div id="ID-all" data-layout-allow-overflow>
      <div class="ID-row" id="ID-r1" aria-hidden="true" data-layout-allow-overflow>GHOSTSPANS</div>
      <div class="ID-row" id="ID-r2" data-layout-allow-overflow><span>W1</span><em>W2</em></div>
      <div class="ID-row" id="ID-r3" aria-hidden="true" data-layout-allow-overflow>GHOSTSPANS</div>
    </div>
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#ID-all", { x: 600, skewX: -12, filter: "blur(24px)" }, { x: 0, skewX: 0, filter: "blur(0px)", duration: 0.32, ease: "expo.out" }, 0);
      tl.fromTo("#ID-r1", { x: -200 }, { x: -620, duration: 1, ease: "none" }, 0);
      tl.fromTo("#ID-r3", { x: -700 }, { x: -260, duration: 1, ease: "none" }, 0);
      tl.fromTo("#ID-r2", { x: 160, scale: 1.08 }, { x: -120, scale: 1, duration: 1, ease: "power1.out" }, 0);
      tl.fromTo("#ID-r2 em", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, 0.18);
      tl.to("#ID-all", { x: -700, skewX: 12, filter: "blur(24px)", duration: 0.18, ease: "power3.in" }, 0.82);
      window.__timelines["CID"] = tl;
    })();
  </script>
</template>
</body>
</html>
'''
def build(fname, id_, cid, bg, ghost, fg, acc, w1, w2, ghostword):
    spans = "".join("<span>%s</span>" % ghostword for _ in range(5))
    s = TPL.replace("GHOSTSPANS", spans).replace("CID", cid).replace("ID", id_)
    s = s.replace("BG", bg).replace("GHOST", ghost).replace("FG", fg).replace("ACC", acc).replace("W1", w1).replace("W2", w2)
    open(os.path.join(ROOT, "compositions", "scenes", fname), "w").write(s)

build("s08-giant1.html", "s08", "s08-giant1", "linear-gradient(120deg, #E0440D 0%, #EE5016 55%, #FF6A2A 100%)",
      "rgba(18,17,15,0.16)", "#12110F", "#FFFFFF", "Your", "captions.", "your rules ·")
build("s11-giant2.html", "s11", "s11-giant2", "linear-gradient(120deg, #1C3F9E 0%, #2A52C4 60%, #3A63D8 100%)",
      "rgba(243,240,232,0.14)", "#F3F0E8", "#FFB596", "Your", "style.", "has DNA ·")
print("ok")
