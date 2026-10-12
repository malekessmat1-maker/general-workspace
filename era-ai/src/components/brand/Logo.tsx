import { cn } from "@/lib/cn";

/**
 * Era AI mark: three timeline clips stacked into an "E", cut by a playhead.
 * The clips inherit currentColor; the playhead is champagne.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <rect x="3" y="6" width="23" height="5" rx="1.5" fill="currentColor" />
      <rect x="3" y="13.5" width="15" height="5" rx="1.5" fill="currentColor" />
      <rect x="3" y="21" width="23" height="5" rx="1.5" fill="currentColor" />
      <path d="M20.25 1.5h5.5l-2.75 3.25z" fill="var(--champagne)" />
      <rect x="22.25" y="4" width="1.5" height="26.5" rx="0.75" fill="var(--champagne)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark className="size-7" />
      <span className="font-serif text-[1.75rem] leading-none tracking-[-0.02em]">
        Era
        <span className="ml-1 align-[0.55em] font-mono text-[0.58rem] font-medium tracking-[0.12em] text-highlight-ink">AI</span>
      </span>
    </span>
  );
}
