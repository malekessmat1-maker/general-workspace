{
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.1 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
  document.querySelectorAll(".yr").forEach((el) => (el.textContent = new Date().getFullYear()));

  // Hero art: rays of light spreading from one point, the moment something begins.
  const svg = document.getElementById("rays");
  if (svg) {
    const NS = "http://www.w3.org/2000/svg", cx = 600, cy = 470, N = 64, rays = [];
    const add = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); svg.appendChild(el); return el; };
    for (let i = 0; i < N; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / N);
      rays.push({ el: add("line", { x1: cx, y1: cy, stroke: i % 5 === 0 ? "#c4643a" : "#f1ede4", "stroke-width": i % 5 === 0 ? 1.6 : 1, "stroke-linecap": "round" }), a, len: 300 + Math.random() * 260, ph: Math.random() * 6.28 });
    }
    for (let r = 80; r < 520; r += 70) add("circle", { cx, cy, r, fill: "none", stroke: "#f1ede4", "stroke-opacity": 0.07 });
    add("circle", { cx, cy, r: 16, fill: "#c4643a" });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (t) => {
      for (const r of rays) {
        const L = r.len * (0.82 + 0.18 * Math.sin(t / 1400 + r.ph));
        r.el.setAttribute("x2", cx + Math.cos(r.a) * L); r.el.setAttribute("y2", cy + Math.sin(r.a) * L);
        r.el.setAttribute("stroke-opacity", 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t / 1100 + r.ph)));
      }
      if (!still) requestAnimationFrame(draw);
    };
    draw(0);
  }
}
