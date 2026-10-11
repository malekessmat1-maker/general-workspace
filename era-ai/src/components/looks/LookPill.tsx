import type { Look } from "@/content/looks";
import { cn } from "@/lib/cn";

/** Label pill under a look: half-moon tone glyph + palette dots + name. */
export function LookPill({ look, className }: { look: Look; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs text-white/85", className)}>
      <span aria-hidden className="flex items-center">
        <span className="size-2.5 rounded-full border border-white/60 bg-[linear-gradient(90deg,#fff_50%,transparent_50%)]" />
        {look.dots.slice(0, 2).map((c) => (
          <span key={c} className="-ml-1 size-2.5 rounded-full border border-black/30" style={{ background: c }} />
        ))}
      </span>
      {look.name}
    </span>
  );
}
