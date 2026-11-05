// KineticText: brutalist type primitive. Builds a word as per-letter spans and exposes the three
// kinetic controls the brief asks for: letter-spacing (tracking), skew, and mask reveals.
// All setters are idempotent per frame (they only write when the value changes).
(function () {
  const PK = window.PK;
  class KineticText {
    constructor(parent, text, o = {}) {
      this.o = Object.assign(
        { font: "Anton", size: 200, color: "#080808", tracking: 0, weight: 400, lineHeight: 0.86, upper: true, className: "" },
        o,
      );
      this.root = PK.el("div", { class: "kt " + this.o.className }, parent);
      this.inner = PK.el("div", { class: "kt-inner" }, this.root);
      this.root.style.cssText += `;position:absolute;left:0;top:0;white-space:nowrap;line-height:${this.o.lineHeight};`;
      this.inner.style.cssText = `font-family:'${this.o.font}';font-size:${this.o.size}px;color:${this.o.color};font-weight:${this.o.weight};display:inline-block;will-change:transform;`;
      this.letters = [];
      this.setText(text);
    }
    setText(text) {
      this.text = text;
      this.inner.textContent = "";
      this.letters = [...text].map((ch) => {
        const s = PK.el("span", { class: "kt-l" }, this.inner);
        s.textContent = ch === " " ? " " : ch;
        s.style.display = "inline-block";
        return s;
      });
      this.setTracking(this.o.tracking, true);
    }
    // tracking in em (letter-spacing). The last letter's spacing is cancelled so the word stays centred.
    setTracking(em, force) {
      if (!force && this._tr === em) return;
      this._tr = em;
      this.letters.forEach((s, i) => {
        s.style.marginRight = i < this.letters.length - 1 ? em + "em" : "0";
      });
    }
    // position the word by its centre (x, y in stage px), with scale/skew
    place(x, y, sx = 1, sy = 1, skewX = 0, rot = 0) {
      const v = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) translate(-50%,-50%) rotate(${rot.toFixed(3)}deg) skewX(${skewX.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
      PK.css(this.root, "transform", v);
    }
    // mask reveal: p 0..1, dir 'up' | 'down' | 'left' | 'right'
    reveal(p, dir = "up") {
      const q = ((1 - PK.clamp(p)) * 100).toFixed(2) + "%";
      let v = "none";
      if (p < 1) {
        if (dir === "up") v = `inset(${q} -20% -20% -20%)`;
        else if (dir === "down") v = `inset(-20% -20% ${q} -20%)`;
        else if (dir === "right") v = `inset(-20% ${q} -20% -20%)`;
        else v = `inset(-20% -20% -20% ${q})`;
      }
      PK.css(this.root, "clipPath", v);
    }
    opacity(a) {
      PK.css(this.root, "opacity", a.toFixed(3));
    }
    color(c) {
      PK.css(this.inner, "color", c);
    }
  }
  PK.KineticText = KineticText;
})();
