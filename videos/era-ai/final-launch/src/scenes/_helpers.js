      // ---- shared helpers (injected by scripts/build_comps.py) ----
      const __root = document.getElementById(__ID);
      let W = 1920, H = 1080, P = 1, VERT = false, SQ = false, WIDE = true;
      function measure() {
        // the host stamps data-width/height on the scene root; fall back to the laid-out box
        const hw = parseFloat(__root.getAttribute("data-width")) || 0, hh = parseFloat(__root.getAttribute("data-height")) || 0;
        W = __root.clientWidth || hw || 1920; H = __root.clientHeight || hh || 1080; P = Math.min(W, H) / 1080;
        VERT = H > W * 1.2; SQ = !VERT && W < H * 1.2; WIDE = !VERT && !SQ;
      }
      function seeded(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
      function q(sel) { return __root.querySelector(sel); }
      function qa(sel) { return __root.querySelectorAll(sel); }
      function splitWords(sel) {
        qa(sel).forEach((el) => {
          if (el.dataset.split) return; el.dataset.split = "1";
          const nodes = [...el.childNodes]; el.textContent = "";
          nodes.forEach((n) => {
            if (n.nodeType === 3) {
              n.textContent.split(/(\s+)/).forEach((tok) => {
                if (!tok) return;
                if (/^\s+$/.test(tok)) el.appendChild(document.createTextNode(" "));
                else { const s = document.createElement("span"); s.className = "w"; s.textContent = tok; el.appendChild(s); }
              });
            } else if (n.nodeType === 1) { n.classList.add("w"); el.appendChild(n); }
          });
        });
      }
      // word-by-word rise with a soft blur; returns the end time
      function rise(tl, sel, at, o = {}) {
        const ws = qa(sel + " .w"); const st = o.stagger ?? 0.06; const d = o.dur ?? 0.5; const y = (o.y ?? 46) * P;
        ws.forEach((w, k) => tl.fromTo(w, { opacity: 0, y: y, filter: "blur(" + (8 * P) + "px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: d, ease: o.ease || "expo.out" }, at + k * st));
        return at + ws.length * st + d;
      }
      function fadeOut(tl, sel, at, d = 0.25, y = -20) { tl.to(qa(sel), { opacity: 0, y: y * P, duration: d, ease: "power2.in" }, at); }
      // stepped film flicker / gate weave on an element (seeded, 24 steps per second)
      function weave(tl, sel, a, b, amp = 2, seed = 7) { const r = seeded(seed); for (let t = a; t < b; t += 1 / 24) tl.set(q(sel), { x: (r() - 0.5) * amp * P, y: (r() - 0.5) * amp * 1.4 * P }, t); }
      function flicker(tl, sel, a, b, lo = 0, hi = 0.16, seed = 3) { const r = seeded(seed); for (let t = a; t < b; t += 1 / 24) tl.set(q(sel), { opacity: lo + (hi - lo) * r() }, t); }
      // per-instance mode ("hero" | "teaser") from data-variable-values, read robustly
      function sceneMode() {
        let m = "";
        try { const v = window.__hyperframes && window.__hyperframes.getVariables ? window.__hyperframes.getVariables(__root) : null; if (v && v.mode) m = v.mode; } catch (e) {}
        try { const c = getComputedStyle(__root).getPropertyValue("--mode").trim().replace(/["']/g, ""); if (c) m = c; } catch (e) {}
        try { const host = __root.closest("[data-variable-values]"); if (host) { const o = JSON.parse(host.getAttribute("data-variable-values")); if (o.mode) m = o.mode; } } catch (e) {}
        return m || "hero";
      }
