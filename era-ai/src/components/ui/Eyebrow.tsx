import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Timecode-style section label, e.g. "00:01 — Captions". */
export function Eyebrow({ code, children, className }: { code?: string; children: ReactNode; className?: string }) {
  return (
    <p className={cn("t-label flex items-center gap-3 text-muted", className)}>
      {code && <span className="text-highlight-ink">{code}</span>}
      {code && <span aria-hidden className="h-px w-6 bg-line-strong" />}
      <span>{children}</span>
    </p>
  );
}
