"use client";

import { useId } from "react";
import { captionSpeed, captionWpm, clampCaptionSpeed, formatCaptionSpeed } from "@/content/captions";
import { cn } from "@/lib/cn";

/**
 * Caption speed: a line with a handle you drag (or move with the arrow keys). Built on a native
 * range input, so keyboard, touch and screen readers work as standard; the marks below jump to
 * common speeds.
 */
export function SpeedLine({ value, onChange, className, label = "Caption speed" }: { value: number; onChange: (speed: number) => void; className?: string; label?: string }) {
  const id = useId();
  const { min, max, step, marks } = captionSpeed;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const describe = (v: number) => (v < 0.95 ? "Slower" : v > 1.05 ? "Faster" : "Natural");

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="t-label text-muted">
          {label}
        </label>
        <span className="font-mono text-xs tabular-nums text-ink-2" aria-hidden>
          <span className="font-semibold text-ink">{formatCaptionSpeed(value)}</span> · {describe(value)} · {captionWpm(value)} wpm
        </span>
      </div>
      <div className="relative h-8">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clampCaptionSpeed(Number(e.target.value)))}
          aria-valuetext={`${formatCaptionSpeed(value)}, ${describe(value).toLowerCase()}, about ${captionWpm(value)} words a minute`}
          style={{ ["--p" as string]: `${pct(value)}%` }}
          className={cn(
            "absolute inset-0 h-8 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none",
            // track: a thin line, filled up to the handle
            "[&::-webkit-slider-runnable-track]:h-[3px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(90deg,var(--accent)_var(--p),var(--line-strong)_var(--p))]",
            "[&::-moz-range-track]:h-[3px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[var(--line-strong)] [&::-moz-range-progress]:h-[3px] [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-[var(--accent)]",
            // handle
            "[&::-webkit-slider-thumb]:-mt-[10.5px] [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[var(--accent)] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.25)] [&::-webkit-slider-thumb]:transition-transform active:[&::-webkit-slider-thumb]:scale-110",
            "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[var(--accent)] [&::-moz-range-thumb]:bg-white",
            "focus-visible:[&::-webkit-slider-thumb]:outline-2 focus-visible:[&::-webkit-slider-thumb]:outline-offset-2 focus-visible:[&::-webkit-slider-thumb]:outline-[var(--focus)]",
            "focus-visible:[&::-moz-range-thumb]:outline-2 focus-visible:[&::-moz-range-thumb]:outline-offset-2 focus-visible:[&::-moz-range-thumb]:outline-[var(--focus)]",
          )}
        />
      </div>
      <div className="relative mt-1 h-5 text-[11px]">
        {marks.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            aria-label={`Set caption speed to ${formatCaptionSpeed(m)}`}
            className={cn(
              "absolute -translate-x-1/2 rounded px-1 font-mono tabular-nums transition-colors hover:text-ink",
              Math.abs(value - m) < 0.001 ? "font-semibold text-accent-ink" : "text-muted",
            )}
            style={{ left: `calc(12px + (100% - 24px) * ${pct(m) / 100})` }}
          >
            {formatCaptionSpeed(m)}
          </button>
        ))}
      </div>
    </div>
  );
}
