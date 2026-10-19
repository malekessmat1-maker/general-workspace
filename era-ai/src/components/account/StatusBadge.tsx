import { cn } from "@/lib/cn";

const labels: Record<string, { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-surface text-ink-2" },
  in_production: { label: "In production", cls: "bg-[color-mix(in_oklab,var(--track-motion)_18%,transparent)] text-ink" },
  delivered: { label: "Delivered", cls: "bg-[color-mix(in_oklab,var(--success)_18%,transparent)] text-ink" },
  cancelled: { label: "Cancelled", cls: "bg-surface text-muted line-through" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = labels[status] ?? labels.queued;
  return <span className={cn("t-label inline-flex rounded-full px-2.5 py-1.5 text-[10px]", s.cls)}>{s.label}</span>;
}
