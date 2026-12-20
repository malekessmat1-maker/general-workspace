// Scroll reveal
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 80}ms`; io.observe(el); });
document.getElementById("year").textContent = new Date().getFullYear();

// Background: a slow field of drifting points that link when close, like something forming.
const c = document.getElementById("field"), x = c.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let W, H, P = [], dpr = Math.min(devicePixelRatio || 1, 2);
function size() {
  W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round(Math.min(110, W * H / 14000));
  P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: Math.random() * 1.4 + .4 }));
}
function frame() {
  x.clearRect(0, 0, W, H);
  const g = x.createRadialGradient(W * .7, H * .2, 0, W * .7, H * .2, Math.max(W, H) * .8);
  g.addColorStop(0, "rgba(120,80,200,.16)"); g.addColorStop(.5, "rgba(40,90,140,.06)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const p of P) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 130) { x.strokeStyle = `rgba(200,180,255,${(1 - d / 130) * .16})`; x.lineWidth = 1; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
  }
  for (const p of P) { x.fillStyle = "rgba(241,237,228,.55)"; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
  if (!still) requestAnimationFrame(frame);
}
addEventListener("resize", size); size(); frame();
