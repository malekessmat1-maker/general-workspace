import { cn } from "@/lib/cn";

/**
 * Era AI mark: three timeline clips stacked into an "E", cut by a playhead.
 * The clips inherit currentColor; the playhead is always Ember (the signal colour), whatever the UI accent.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <rect x="3" y="6" width="23" height="5" rx="1.25" fill="currentColor" />
      <rect x="3" y="13.5" width="15" height="5" rx="1.25" fill="currentColor" />
      <rect x="3" y="21" width="23" height="5" rx="1.25" fill="currentColor" />
      <path d="M20.25 1.5h5.5l-2.75 3.25z" fill="var(--signal)" />
      <rect x="22.25" y="4" width="1.5" height="26.5" rx="0.75" fill="var(--signal)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark className="size-7" />
      <span className="font-display text-[1.6rem] font-bold leading-none tracking-[-0.05em]">
        era
        <span className="ml-0.5 align-super font-mono text-[0.6rem] font-medium tracking-[0.08em] text-signal-ink">AI</span>
      </span>
    </span>
  );
}
