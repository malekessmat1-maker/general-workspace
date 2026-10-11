import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Plate = "dusk" | "studio" | "coast";

/**
 * A viewer frame: an abstract "footage" plate, a stylised subject, and safe-area
 * guides. Everything visual is drawn in code — no stock footage required.
 */
export function Monitor({
  plate = "dusk",
  ratio = "9/16",
  subject = true,
  label,
  className,
  style,
  children,
}: {
  plate?: Plate;
  ratio?: "9/16" | "16/9" | "4/5" | "1/1";
  subject?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn("relative isolate overflow-hidden rounded-[var(--radius-md)] bg-screen text-screen-ink grain", `plate-${plate}`, className)}
      style={{ aspectRatio: ratio, ...style }}
    >
      {subject && <Subject />}
      {children}
      {label && (
        <span className="absolute left-3 top-3 z-10 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/75">
          <span className="size-1.5 rounded-full bg-[#ff3b30]" aria-hidden />
          {label}
        </span>
      )}
      <SafeArea />
    </div>
  );
}

/** Silhouetted presenter — stands in for real footage in every preview. */
export function Subject({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 200 220"
      aria-hidden
      className={cn("absolute bottom-0 left-1/2 max-h-[78%] w-[78%] -translate-x-1/2", className)}
      style={style}
      preserveAspectRatio="xMidYMax meet"
    >
      <circle cx="100" cy="70" r="38" fill="#1b1916" />
      <path d="M18 220c4-62 40-96 82-96s78 34 82 96z" fill="#1b1916" />
      <path d="M70 52c10-14 46-16 60 4" stroke="rgba(255,255,255,0.12)" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function SafeArea() {
  const corner = "absolute size-3 border-white/35";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-[5%] z-10">
      <span className={cn(corner, "left-0 top-0 border-l border-t")} />
      <span className={cn(corner, "right-0 top-0 border-r border-t")} />
      <span className={cn(corner, "bottom-0 left-0 border-b border-l")} />
      <span className={cn(corner, "bottom-0 right-0 border-b border-r")} />
    </div>
  );
}
