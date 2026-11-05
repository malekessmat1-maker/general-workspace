// UIOverlay: motion-tool + camera UI vocabulary, all drawn as crisp SVG/DOM and driven per frame.
//   HUD (camera): framing brackets, [● REC 00:XX], frame counter, aperture / shutter / ISO readouts.
//   Motion-tool: null-object crosshair, layer bounding box with handles, keyframe diamonds,
//   timeline scrubber, bezier handle (with drag), cursor.
(function () {
  const PK = window.PK;
  const MONO = "'JetBrains Mono'";

  // ---------------- camera HUD ----------------
  class HUD {
    constructor(parent) {
      this.root = PK.el("div", { id: "hud", style: "position:absolute;inset:0;pointer-events:none;" }, parent);
      const s = (this.svg = PK.svg("svg", { width: "1080", height: "1920", viewBox: "0 0 1080 1920", style: "position:absolute;inset:0" }, this.root));
      const L = 46, I = 44; // bracket arm, inset
      const corners = [
        [I, I + 70, I, I, I + L, I], // top-left (under the REC line)
        [1080 - I - L, I, 1080 - I, I, 1080 - I, I + L],
        [I, 1920 - I - L, I, 1920 - I, I + L, 1920 - I],
        [1080 - I - L, 1920 - I, 1080 - I, 1920 - I, 1080 - I, 1920 - I - L],
      ];
      this.brackets = corners.map((c) => PK.svg("polyline", { points: `${c[0]},${c[1]} ${c[2]},${c[3]} ${c[4]},${c[5]}`, fill: "none", "stroke-width": "3" }, s));
      // centre crosshair (tiny)
      this.cross = PK.svg("path", { d: "", "stroke-width": "2", fill: "none" }, s);
      this.recDot = PK.svg("circle", { cx: I + 12, cy: I + 26, r: "9" }, s);
      const txt = (x, y, anchor, size) => {
        const t = PK.svg("text", { x, y, "text-anchor": anchor, "font-family": "JetBrains Mono", "font-size": size, "font-weight": "700", "letter-spacing": "1" }, s);
        return t;
      };
      this.rec = txt(I + 32, I + 35, "start", 26);
      this.frame = txt(I + 32, I + 64, "start", 18);
      this.ap = txt(1080 - I, I + 35, "end", 22);
      this.ap2 = txt(1080 - I, I + 64, "end", 18);
      this.meter = PK.svg("g", {}, s); // audio-meter ticks under the aperture readout
      this.ticks = [];
      for (let i = 0; i < 12; i++) this.ticks.push(PK.svg("rect", { x: 1080 - I - 12 * 11 + i * 11 - 6, y: I + 76, width: "7", height: "10" }, this.meter));
    }
    // theme: 'dark' ink on light backgrounds, 'light' ink on dark backgrounds
    update(f, theme, ink, alpha = 1) {
      const col = ink || (theme === "dark" ? "#080808" : "#F4F4F6");
      if (this._col !== col) {
        this._col = col;
        this.brackets.forEach((b) => b.setAttribute("stroke", col));
        this.cross.setAttribute("stroke", col);
        [this.rec, this.frame, this.ap, this.ap2].forEach((t) => t.setAttribute("fill", col));
        this.ticks.forEach((t) => t.setAttribute("fill", col));
      }
      PK.css(this.root, "opacity", alpha.toFixed(3));
      const fi = Math.floor(f);
      const sec = Math.floor(fi / 60);
      this.rec.textContent = `REC 00:${String(sec).padStart(2, "0")}`;
      this.frame.textContent = `F ${String(fi).padStart(4, "0")} / 2700  60P`;
      this.recDot.setAttribute("fill", fi % 60 < 40 ? "#FF1A2A" : "transparent");
      // aperture readouts step at scene changes (like a real rig being re-set between setups)
      const sc = PK.C.scenes.findIndex((s) => fi >= s.from && fi < s.to);
      const AP = ["f/1.4", "f/2.0", "f/2.8", "f/1.4", "f/4.0", "f/2.0", "f/5.6", "f/1.4"];
      const SH = ["1/120", "1/125", "1/250", "1/100", "1/120", "1/500", "1/60", "1/50"];
      const ISO = ["ISO 400", "ISO 3200", "ISO 1600", "ISO 400", "ISO 2500", "ISO 800", "ISO 1250", "ISO 3200"];
      const k = Math.max(0, sc);
      this.ap.textContent = `${AP[k]}  ${SH[k]}`;
      this.ap2.textContent = `${ISO[k]}  216°  9:16`;
      const b = PK.beatInfo(fi);
      const lvl = Math.max(0, 1 - b.since / b.len) * 0.75 + 0.25 * (0.5 + 0.5 * PK.noise(fi * 0.4, 3));
      this.ticks.forEach((t, i) => t.setAttribute("opacity", i / 12 < lvl ? (i > 9 ? "1" : "0.75") : "0.15"));
    }
  }

  // ---------------- motion-tool primitives (SVG) ----------------
  // null-object crosshair (AE "null"): square + cross + label
  function nullObject(parent, label, col = "#FF1A2A") {
    const g = PK.svg("g", {}, parent);
    PK.svg("rect", { x: "-14", y: "-14", width: "28", height: "28", fill: "none", stroke: col, "stroke-width": "2.5" }, g);
    PK.svg("path", { d: "M-34 0H34M0 -34V34", stroke: col, "stroke-width": "2" }, g);
    PK.svg("circle", { r: "4", fill: col }, g);
    if (label) {
      const t = PK.svg("text", { x: "22", y: "-22", fill: col, "font-family": "JetBrains Mono", "font-size": "18", "font-weight": "700" }, g);
      t.textContent = label;
    }
    return g;
  }
  // layer bounding box with 8 handles + anchor; returns {g, set(x,y,w,h)}
  function boundingBox(parent, col = "#FF1A2A", label) {
    const g = PK.svg("g", {}, parent);
    const r = PK.svg("rect", { fill: "none", stroke: col, "stroke-width": "2" }, g);
    const hs = [];
    for (let i = 0; i < 8; i++) hs.push(PK.svg("rect", { width: "14", height: "14", fill: "#F4F4F6", stroke: col, "stroke-width": "2" }, g));
    const anchor = PK.svg("g", {}, g);
    PK.svg("circle", { r: "9", fill: "none", stroke: col, "stroke-width": "2" }, anchor);
    PK.svg("path", { d: "M-16 0H16M0 -16V16", stroke: col, "stroke-width": "2" }, anchor);
    let t = null;
    if (label) {
      t = PK.svg("text", { fill: col, "font-family": "JetBrains Mono", "font-size": "18", "font-weight": "700" }, g);
      t.textContent = label;
    }
    return {
      g,
      set(x, y, w, h) {
        r.setAttribute("x", x); r.setAttribute("y", y); r.setAttribute("width", w); r.setAttribute("height", h);
        const pts = [[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]];
        pts.forEach((p, i) => { hs[i].setAttribute("x", p[0] - 7); hs[i].setAttribute("y", p[1] - 7); });
        anchor.setAttribute("transform", `translate(${x + w / 2},${y + h / 2})`);
        if (t) { t.setAttribute("x", x); t.setAttribute("y", y - 14); }
      },
    };
  }
  // keyframe diamond
  function diamond(parent, x, y, size = 13, col = "#FF1A2A") {
    return PK.svg("path", { d: `M${x} ${y - size}L${x + size} ${y}L${x} ${y + size}L${x - size} ${y}Z`, fill: col, stroke: "#080808", "stroke-width": "1.5" }, parent);
  }
  // mouse cursor arrow (DOM-sized svg group, tip at 0,0)
  function cursor(parent) {
    const g = PK.svg("g", {}, parent);
    PK.svg("path", { d: "M0 0L0 40L10 30L17 46L24 43L17 27L31 27Z", fill: "#F4F4F6", stroke: "#080808", "stroke-width": "2.5", "stroke-linejoin": "round" }, g);
    return g;
  }

  PK.UI = { HUD, nullObject, boundingBox, diamond, cursor, MONO };
})();
