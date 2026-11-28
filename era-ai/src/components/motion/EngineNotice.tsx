import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";

/** Shown in place of a Motion tool while Era's engine doesn't answer: what happened, that nothing is lost, what to do. */
export function EngineNotice({ title = "Motion is resting for a moment", children, action }: { title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-line-strong bg-raised p-5 text-sm">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface">
        <CloudOff className="size-4 text-accent-ink" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        <p className="mt-1 text-muted">
          {children ?? "Era's motion engine is unavailable right now. Your work is safe; please try again later."}
        </p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

/** A small "Coming soon" label. */
export function SoonBadge() {
  return <span className="t-label rounded-full border border-line px-2 py-1 text-[10px] text-muted">Coming soon</span>;
}
