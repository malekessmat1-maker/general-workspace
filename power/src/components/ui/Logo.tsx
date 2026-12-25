export function LogoMark({ className = "h-6 w-6", color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        fill={color}
        fillRule="evenodd"
        d="M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z"
      />
    </svg>
  );
}

export function Logo({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-7 w-7" color={dark ? "#fff" : "#0B0B0D"} />
      <span className={`text-[17px] font-bold tracking-[-0.04em] ${dark ? "text-white" : "text-ink"}`}>POWER</span>
    </span>
  );
}
