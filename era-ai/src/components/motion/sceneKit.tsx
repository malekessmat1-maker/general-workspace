import type { CSSProperties } from "react";

/** Looping entrance: holds the finished frame for most of the loop. */
export const a = (name: string, dur = "5s", delay = 0, ease = "var(--ease-out-expo)"): CSSProperties => ({
  animation: `${name} ${dur} ${ease} ${delay}s infinite both`,
});
/** Plain continuous loop. */
export const loop = (name: string, dur = "8s", ease = "linear"): CSSProperties => ({ animation: `${name} ${dur} ${ease} infinite` });

export const display = "font-display font-extrabold leading-[0.9] tracking-[-0.04em]";
export const label = "font-mono text-[3.4cqw] uppercase tracking-[0.18em]";
export const Grain = () => <div className="grain pointer-events-none absolute inset-0" />;

/** Picks a variant by name, or by number for occurrence-indexed scenes. */
export function pick<T extends string>(v: string | undefined, options: readonly T[]): T {
  if (v && (options as readonly string[]).includes(v)) return v as T;
  const n = Number(v ?? 0);
  return options[(Number.isFinite(n) ? n : 0) % options.length];
}
