"use client";

import { cn } from "@/lib/cn";

type P = { id: string; label: string; description: string; badge?: string | null };

/** A grid of named presets (camera moves, effects): one pressed at a time. */
export function PresetPicker({ label, presets, value, onChange, tone = "page", disabled }: { label: string; presets: readonly P[]; value: string | null; onChange: (id: string) => void; tone?: "page" | "stage"; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-2 gap-2", tone === "page" && "sm:grid-cols-3")}>
      {presets.map((p) => {
        const on = value === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(p.id)}
            title={p.description}
            className={cn(
              "min-h-16 rounded-[var(--radius-md)] border p-3 text-start transition-colors duration-[var(--dur-fast)] disabled:opacity-50",
              tone === "stage"
                ? on ? "border-stage-accent bg-white/10 text-white" : "border-stage-line bg-stage-raised text-stage-ink hover:border-stage-line-strong"
                : on ? "border-accent bg-raised text-ink" : "border-line bg-surface text-ink-2 hover:border-line-strong",
            )}
          >
            <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm font-medium">
              {p.label}
              {p.badge && <span className={cn("text-[10px] uppercase tracking-wide", tone === "stage" ? "text-stage-muted" : "text-muted")}>{p.badge}</span>}
            </span>
            <span className={cn("mt-1 line-clamp-2 block text-xs", tone === "stage" ? "text-stage-muted" : "text-muted")}>{p.description}</span>
          </button>
        );
      })}
    </div>
  );
}
