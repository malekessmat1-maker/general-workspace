<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #x-rewind { background: #000; }
    #xr-type { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    #xr-tw { font-family: "JetBrains Mono", monospace; font-weight: 500; font-size: calc(52 * var(--p)); letter-spacing: 0.02em; color: #F3F0E8; white-space: pre; display: flex; align-items: center; }
    #xr-tw span { display: none; }
    #xr-tw i { display: block; width: calc(26 * var(--p)); height: calc(54 * var(--p)); margin-left: calc(4 * var(--p)); background: #FF5A1F; }
    #xr-rw { position: absolute; inset: 0; opacity: 0; }
    #xr-scan { position: absolute; inset: 0; background: repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0 calc(2 * var(--p)), rgba(0,0,0,0.25) calc(2 * var(--p)) calc(4 * var(--p))); }
    #xr-band { position: absolute; left: 0; right: 0; height: 12%; top: 0; background: linear-gradient(to bottom, rgba(255,255,255,0), rgba(230,240,255,0.35) 45%, rgba(255,255,255,0)); }
    #xr-osd { position: absolute; left: calc(60 * var(--p)); top: calc(50 * var(--p)); font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: calc(46 * var(--p)); color: #F2F6EA; text-shadow: calc(3 * var(--p)) calc(3 * var(--p)) 0 rgba(0,0,0,0.85); white-space: nowrap; }
    #xr-tc { position: absolute; right: calc(60 * var(--p)); top: calc(50 * var(--p)); font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: calc(40 * var(--p)); color: #F2F6EA; text-shadow: calc(3 * var(--p)) calc(3 * var(--p)) 0 rgba(0,0,0,0.85); }
    #xr-tc span { display: none; }
    @container (aspect-ratio < 0.8) { #xr-osd, #xr-tc { top: calc(260 * var(--p)); } }
  </style>

  <div id="x-rewind" data-composition-id="x-rewind" data-width="1920" data-height="1080">
    <div id="xr-type"><div id="xr-tw">One more thing.</div></div>
    <div id="xr-rw">
      <video id="xr-v" class="clip full" src="assets/footage/x-rewind.mp4" muted playsinline data-start="1.2" data-duration="1.3" data-media-start="0" data-track-index="0"></video>
      <div id="xr-scan"></div><div id="xr-band"></div>
      <div id="xr-osd">◀◀ REWIND</div>
      <div id="xr-tc"></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        // typewriter (audio: 47.72 -> local 0.22, 42 ms a key)
        const el = q("#xr-tw"); const t = el.textContent; el.textContent = "";
        [...t].forEach((c) => { const s = document.createElement("span"); s.textContent = c; el.appendChild(s); }); const cur = document.createElement("i"); el.appendChild(cur);
        el.querySelectorAll("span").forEach((s, k) => tl.set(s, { display: "inline" }, 0.22 + k * 0.042));
        [0.0, 0.95].forEach((a) => { tl.set(cur, { opacity: 1 }, a); tl.set(cur, { opacity: 0 }, a + 0.18); tl.set(cur, { opacity: 1 }, a + 0.36); });
        tl.set("#xr-type", { opacity: 0 }, 1.2);
        // the rewind: counter races back to zero
        tl.set("#xr-rw", { opacity: 1 }, 1.2);
        const tc = q("#xr-tc"); const n = 31;
        for (let k = 0; k < n; k++) { const u = k / (n - 1); const sec = 0.5 + (47.3 - 0.5) * Math.pow(1 - u, 1.6); const s = document.createElement("span");
          s.textContent = "00:" + String(Math.floor(sec)).padStart(2, "0") + ":" + String(Math.floor((sec % 1) * 24)).padStart(2, "0"); tc.appendChild(s);
          tl.set(s, { display: "inline" }, 1.2 + k / 24); if (k < n - 1) tl.set(s, { display: "none" }, 1.2 + (k + 1) / 24); }
        tl.fromTo("#xr-band", { yPercent: -100 }, { yPercent: 800, duration: 0.45, ease: "none", repeat: 2 }, 1.2);
        window.__timelines["x-rewind"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
