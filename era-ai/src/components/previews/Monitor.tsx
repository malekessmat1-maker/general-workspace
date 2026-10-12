import type { CSSProperties, ReactNode } from "react";
import { mediaClips, type StockClip } from "@/content/stock";
import { VideoLayer } from "./VideoLayer";
import { cn } from "@/lib/cn";

/**
 * A viewer frame for previews: real licensed footage (or a flat stage for
 * full-motion graphics), a readability gradient and safe-area guides.
 */
export function Monitor({
  ratio = "9/16",
  video = mediaClips.captionTest,
  stage,
  videoPaused,
  label,
  className,
  style,
  children,
}: {
  ratio?: "9/16" | "16/9" | "4/5" | "1/1";
  /** Footage behind the preview. Ignored when `stage` is set. */
  video?: StockClip;
  /** Full-motion graphics: a flat coloured stage instead of footage. */
  stage?: boolean;
  /** Show the clip's still instead of playing it (saves decoding in grids). */
  videoPaused?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden rounded-[var(--radius-md)] bg-screen text-screen-ink", className)} style={{ aspectRatio: ratio, ...style }}>
      {!stage && (
        <>
          <VideoLayer key={video.src} clip={video} paused={videoPaused} />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.28)_0%,transparent_26%,transparent_52%,rgba(0,0,0,0.5)_100%)]" />
        </>
      )}
      {children}
      {label && (
        <span className="absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/85 backdrop-blur-sm">
          <span className="size-1.5 rounded-full bg-champagne" aria-hidden />
          {label}
        </span>
      )}
      <SafeArea />
    </div>
  );
}

function SafeArea() {
  const corner = "absolute size-3 border-white/30";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-[5%] z-10">
      <span className={cn(corner, "left-0 top-0 border-l border-t")} />
      <span className={cn(corner, "right-0 top-0 border-r border-t")} />
      <span className={cn(corner, "bottom-0 left-0 border-b border-l")} />
      <span className={cn(corner, "bottom-0 right-0 border-b border-r")} />
    </div>
  );
}
