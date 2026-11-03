      // ---- shared helpers (injected by src/utilities/build.py) ----
      const __root = document.getElementById(__ID);
      let W = 1920, H = 1080, P = 1, VERT = false;
      function measure() {
        const hw = parseFloat(__root.getAttribute("data-width")) || 0, hh = parseFloat(__root.getAttribute("data-height")) || 0;
        W = __root.clientWidth || hw || 1920; H = __root.clientHeight || hh || 1080; P = Math.min(W, H) / 1080; VERT = H > W * 1.2;
      }
      function seeded(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
      function q(sel) { return __root.querySelector(sel); }
      function qa(sel) { return __root.querySelectorAll(sel); }
      function splitWords(sel) {
        qa(sel).forEach((el) => {
          if (el.dataset.split) return; el.dataset.split = "1";
          const nodes = [...el.childNodes]; el.textContent = "";
          nodes.forEach((n) => {
            if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((tok) => { if (!tok) return; if (/^\s+$/.test(tok)) el.appendChild(document.createTextNode(" ")); else { const s = document.createElement("span"); s.className = "w"; s.textContent = tok; el.appendChild(s); } });
            else if (n.nodeType === 1) { n.classList.add("w"); el.appendChild(n); }
          });
        });
      }
      function rise(tl, sel, at, o = {}) {
        const ws = qa(sel + " .w"); const st = o.stagger ?? 0.08; const d = o.dur ?? 0.9; const y = (o.y ?? 24) * P;
        ws.forEach((w, k) => tl.fromTo(w, { opacity: 0, y: y, filter: "blur(" + (6 * P) + "px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: d, ease: o.ease || "power3.out" }, at + k * st));
        return at + ws.length * st + d;
      }
      // stepped film flicker / gate weave (seeded, 24 steps per second) — deterministic
      function weave(tl, sel, a, b, amp = 2, seed = 7) { const r = seeded(seed); for (let t = a; t < b; t += 1 / 24) tl.set(q(sel), { x: (r() - 0.5) * amp * P, y: (r() - 0.5) * amp * 1.4 * P }, t); }
      function flicker(tl, sel, a, b, lo = 0, hi = 0.16, seed = 3) { const r = seeded(seed); for (let t = a; t < b; t += 1 / 24) tl.set(q(sel), { opacity: lo + (hi - lo) * r() }, t); }
      // chapter label in / out
      function chapter(tl, at, hold = 2.6) {
        tl.fromTo(q(".chap"), { opacity: 0, x: -10 * P }, { opacity: 1, x: 0, duration: 0.9, ease: "power2.out" }, at);
        tl.fromTo(q(".chap .bar"), { scaleX: 0 }, { scaleX: 1, duration: 1.0, ease: "power3.out" }, at + 0.1);
        tl.to(q(".chap"), { opacity: 0, duration: 0.8, ease: "power2.in" }, at + hold);
      }
      // camera move on a photo: from/to {s, x, y} where x/y are % offsets; transform-origin = focal point (fx, fy in %)
      function cam(tl, sel, at, dur, f, from, to, ease = "sine.inOut") {
        const el = q(sel); tl.set(el, { transformOrigin: f[0] + "% " + f[1] + "%" }, 0);
        tl.fromTo(el, { scale: from[0], xPercent: from[1], yPercent: from[2] }, { scale: to[0], xPercent: to[1], yPercent: to[2], duration: dur, ease, immediateRender: at <= 0.001 }, at);
      }
      function sceneMode() {
        let m = "";
        try { const host = __root.closest("[data-variable-values]"); if (host) { const o = JSON.parse(host.getAttribute("data-variable-values")); if (o.mode) m = o.mode; } } catch (e) {}
        return m || "hero";
      }
