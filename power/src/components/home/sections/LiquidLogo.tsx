/**
 * Silver "liquid glass" POWER mark that glides slowly through the About band, from the top-left lobe to the
 * bottom-right lobe and back. Pure SVG + CSS (GPU transforms only); still for reduced-motion users.
 */
const BODY = "M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z";
const MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path fill-rule='evenodd' d='${BODY}'/></svg>`)}")`;

export function LiquidLogo() {
  return (
    <div aria-hidden="true" className="liquid-logo-track pointer-events-none absolute inset-0" style={{ containerType: "size" }}>
      <div className="liquid-logo">
        {/* frosted glass: blurs and brightens whatever colour is behind the mark */}
        <div className="absolute inset-0" style={{ WebkitMaskImage: MASK, maskImage: MASK, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", backdropFilter: "blur(10px) saturate(1.6) brightness(1.25)", WebkitBackdropFilter: "blur(10px) saturate(1.6) brightness(1.25)" }} />
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="ll-silver" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="0.28" stopColor="#d9dde3" stopOpacity="0.8" />
              <stop offset="0.5" stopColor="#8f97a3" stopOpacity="0.62" />
              <stop offset="0.72" stopColor="#e9edf1" stopOpacity="0.82" />
              <stop offset="1" stopColor="#a7aeb8" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="ll-rim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.15" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="ll-sheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="ll-dot" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#ffd3da" />
              <stop offset="0.35" stopColor="#ff3d5c" />
              <stop offset="1" stopColor="#9e0b22" />
            </radialGradient>
            <clipPath id="ll-clip">
              <path fillRule="evenodd" d={BODY} />
            </clipPath>
            <filter id="ll-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#1a0006" floodOpacity="0.35" />
            </filter>
          </defs>
          <g filter="url(#ll-shadow)">
            <path fillRule="evenodd" d={BODY} fill="url(#ll-silver)" />
          </g>
          {/* moving reflection, clipped to the mark */}
          <g clipPath="url(#ll-clip)">
            <rect className="liquid-logo-sheen" x="-60" y="-20" width="45" height="140" fill="url(#ll-sheen)" transform="rotate(20 50 50)" />
            <ellipse cx="34" cy="14" rx="30" ry="9" fill="#fff" opacity="0.45" />
          </g>
          {/* glass rim */}
          <path fillRule="evenodd" d={BODY} fill="none" stroke="url(#ll-rim)" strokeWidth="1.4" />
          <circle cx="82" cy="82" r="9" fill="url(#ll-dot)" />
          <circle cx="79.5" cy="79" r="2.6" fill="#fff" opacity="0.7" />
        </svg>
      </div>
      <style>{`
        .liquid-logo {
          position: absolute; left: 0; top: 0;
          width: clamp(64px, 10cqw, 150px); aspect-ratio: 1;
          translate: 9cqw 14cqh;
          animation: liquid-glide 18s cubic-bezier(.45,0,.55,1) infinite alternate;
          will-change: translate, rotate, scale;
        }
        @keyframes liquid-glide {
          0%   { translate: 9cqw 14cqh;  rotate: -8deg; scale: .92; }
          30%  { translate: 32cqw 16cqh; rotate: -2deg; scale: 1; }
          55%  { translate: 57cqw 34cqh; rotate: 4deg;  scale: 1.04; }
          80%  { translate: 68cqw 58cqh; rotate: 7deg;  scale: 1; }
          100% { translate: 78cqw 64cqh; rotate: 10deg; scale: .95; }
        }
        .liquid-logo-sheen { animation: liquid-sheen 4.5s ease-in-out infinite; }
        @keyframes liquid-sheen { 0% { translate: 0 0; } 60%, 100% { translate: 170px 0; } }
        @media (prefers-reduced-motion: reduce) {
          .liquid-logo, .liquid-logo-sheen { animation: none; }
        }
      `}</style>
    </div>
  );
}
