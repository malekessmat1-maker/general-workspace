import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { StockClip, StockShot } from "@/content/stock";
import { VideoLayer } from "./VideoLayer";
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
  photo,
  video,
  videoPaused,
  className,
  style,
  children,
}: {
  /** Real stand-in footage (a stock still); replaces the plate and the drawn presenter. */
  photo?: StockShot;
  /** Stock footage loop; takes precedence over photo. */
  video?: StockClip;
  /** Show the clip's still instead of playing it (saves decoding in grids). */
  videoPaused?: boolean;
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
      {video ? (
        <>
          <VideoLayer key={video.src} clip={video} paused={videoPaused} />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.2)_0%,transparent_30%,transparent_55%,rgba(0,0,0,0.55)_100%)]" />
        </>
      ) : photo ? (
        <>
          <Image src={photo.src} alt="" fill sizes="(max-width: 768px) 50vw, 420px" className="-z-10 object-cover" style={{ objectPosition: photo.focus }} />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.25)_0%,transparent_30%,transparent_55%,rgba(0,0,0,0.55)_100%)]" />
        </>
      ) : (
        subject && <Subject />
      )}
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
      {/* Stylised podcast host: sweater, neck, face with soft shading, hair, glasses, boom mic. */}
      <path d="M14 220c4-50 34-82 86-86 52 4 82 36 86 86z" fill="#2b2f3a" />
      <path d="M14 220c4-50 34-82 86-86" stroke="#f3c79c" strokeOpacity=".35" strokeWidth="3" fill="none" />
      <path d="M72 140c8 10 48 10 56 0l-4-18H76z" fill="#b98468" />
      <path d="M84 132h32v-14H84z" fill="#c99272" />
      <ellipse cx="66" cy="84" rx="6" ry="10" fill="#c99272" />
      <ellipse cx="134" cy="84" rx="6" ry="10" fill="#c99272" />
      <ellipse cx="100" cy="80" rx="34" ry="42" fill="#dcae8f" />
      <path d="M100 38c19 0 34 19 34 42s-15 42-34 42c10-10 16-26 16-42s-6-32-16-42z" fill="#000" opacity=".1" />
      <path d="M64 74c-4-30 14-46 38-46 26 0 40 18 34 46-6-14-20-22-38-22-14 0-26 8-34 22z" fill="#2a1d16" />
      <g stroke="#1b1916" strokeWidth="2.6" fill="none">
        <rect x="74" y="74" width="21" height="15" rx="6" />
        <rect x="105" y="74" width="21" height="15" rx="6" />
        <path d="M95 80h10" />
      </g>
      <path d="M92 106c5 3 11 3 16 0" stroke="#9c6450" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M200 60L150 104" stroke="#1b1916" strokeWidth="4" />
      <rect x="128" y="96" width="18" height="34" rx="9" fill="#18181b" transform="rotate(-38 137 113)" />
      <path d="M131 103l10 13M128 108l10 13" stroke="#3f3f46" strokeWidth="1.4" transform="rotate(-38 137 113) translate(2 -2)" />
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
