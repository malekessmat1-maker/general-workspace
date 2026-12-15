// A slow, smooth colour field: soft radial blobs drifting on the GPU (transform only, no blur
// filters), so it stays fluid on phones. Respects reduced motion.
const BLOBS = [
  { c: "rgba(227,23,55,0.95)", s: "62%", x: "8%", y: "-18%", a: "cf-a 22s" },
  { c: "rgba(255,77,99,0.75)", s: "48%", x: "48%", y: "28%", a: "cf-b 26s" },
  { c: "rgba(255,179,138,0.70)", s: "44%", x: "62%", y: "-24%", a: "cf-c 30s" },
  { c: "rgba(90,11,30,0.95)", s: "58%", x: "-12%", y: "40%", a: "cf-d 24s" },
  { c: "rgba(255,255,255,0.35)", s: "26%", x: "30%", y: "10%", a: "cf-e 18s" },
];

export function ColorField() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(135deg, #160509 0%, #3a0714 45%, #0b0b0d 100%)" }}>
      {BLOBS.map((b) => (
        <span
          key={b.c}
          className="cf-blob absolute rounded-full will-change-transform"
          style={{ width: b.s, aspectRatio: "1", left: b.x, top: b.y, background: `radial-gradient(closest-side, ${b.c}, transparent)`, animation: `${b.a} ease-in-out infinite alternate` }}
        />
      ))}
      <span className="absolute inset-0 opacity-[0.07] mix-blend-overlay" style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")" }} />
      <style>{`
        @keyframes cf-a { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(28%,22%,0) scale(1.18); } }
        @keyframes cf-b { from { transform: translate3d(0,0,0) scale(1.1); } to { transform: translate3d(-34%,-18%,0) scale(0.92); } }
        @keyframes cf-c { from { transform: translate3d(0,0,0) scale(0.95); } to { transform: translate3d(-22%,38%,0) scale(1.2); } }
        @keyframes cf-d { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(36%,-26%,0) scale(1.12); } }
        @keyframes cf-e { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(70%,40%,0) scale(1.4); } }
        @media (prefers-reduced-motion: reduce) { .cf-blob { animation: none !important; } }
      `}</style>
    </div>
  );
}
