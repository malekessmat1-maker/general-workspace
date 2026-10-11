import { Zap } from "lucide-react";
import { formatUsd, priority } from "@/content/pricing";
import { CheckoutButton } from "./CheckoutButton";

/** Compact add-on card. The queue bars visualise "about half the wait". */
export function PriorityCard() {
  return (
    <section id="priority" aria-labelledby="priority-title" className="scroll-mt-24">
      <div className="frame grid gap-6 bg-raised p-5 sm:p-6 md:grid-cols-12 md:items-center">
        <div className="md:col-span-5">
          <p className="t-label flex items-center gap-2 text-accent-ink">
            <Zap className="size-3.5" fill="currentColor" aria-hidden /> Add-on
          </p>
          <h2 id="priority-title" className="mt-3 font-display text-2xl font-semibold tracking-[-0.025em]">
            Priority <span className="text-muted">·</span> {formatUsd(priority.priceCents)}{" "}
            <span className="text-base font-medium text-muted">lifetime</span>
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-2">{priority.detail}</p>
        </div>
        <div className="md:col-span-4" aria-hidden>
          <QueueBar label="Standard" width="100%" tone="bg-line-strong" />
          <QueueBar label="Priority" width="52%" tone="bg-accent" />
          <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">Process → render → export</p>
        </div>
        <div className="md:col-span-3">
          <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="ink" />
          <p className="mt-1 text-center text-xs text-muted">One payment. Applies to every future project.</p>
        </div>
      </div>
    </section>
  );
}

function QueueBar({ label, width, tone }: { label: string; width: string; tone: string }) {
  return (
    <div className="mb-2 grid grid-cols-[4.5rem_1fr] items-center gap-3">
      <span className="text-xs text-muted">{label}</span>
      <span className="h-2.5 rounded-full bg-surface">
        <span className={`block h-full rounded-full ${tone}`} style={{ width }} />
      </span>
    </div>
  );
}
