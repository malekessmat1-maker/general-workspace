/** Fine star dust for the Era for Creators stage (pure CSS, no motion for reduced-motion users). */
export function Starfield({ className = "" }: { className?: string }) {
  const layer = (seed: number, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const x = (Math.sin(seed * 97 + i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(seed * 31 + i * 78.233) * 12543.1234) % 1;
      return `radial-gradient(1px 1px at ${(Math.abs(x) * 100).toFixed(2)}% ${(Math.abs(y) * 100).toFixed(2)}%, rgba(255,255,255,${(0.35 + (i % 5) * 0.12).toFixed(2)}), transparent)`;
    }).join(",");
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 ${className}`}>
      <div className="absolute inset-0" style={{ backgroundImage: layer(1, 70) }} />
      <div className="absolute inset-0 motion-safe:animate-[cr-twinkle_4.5s_ease-in-out_infinite]" style={{ backgroundImage: layer(2, 40) }} />
    </div>
  );
}
