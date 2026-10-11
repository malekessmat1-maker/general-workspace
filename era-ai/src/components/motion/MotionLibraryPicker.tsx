"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { type MotionCategoryId, type MotionStyle, getMotionStyle, motionCategories, stylesIn } from "@/content/motionLibrary";
import { cn } from "@/lib/cn";
import { MotionStyleScene } from "./MotionStyleScene";

/** Category tabs for the Motion library (General first). */
export function MotionCategoryTabs({ value, onChange, className }: { value: MotionCategoryId; onChange: (id: MotionCategoryId) => void; className?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + motionCategories.length) % motionCategories.length;
    onChange(motionCategories[n].id);
    refs.current[n]?.focus();
  }
  return (
    <div role="tablist" aria-label="Motion categories" className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0", className)}>
      {motionCategories.map((c, i) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(c.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
              on ? "border-ink bg-ink text-bg" : "border-line-strong text-ink hover:border-ink",
            )}
          >
            {c.name}
            <span className={cn("font-mono text-[11px]", on ? "text-bg/70" : "text-muted")}>{stylesIn(c.id).length}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Category tabs + a grid of live style previews. With `value`/`onChange` it
 * is a single-choice picker (Style Test); without, a browse-only gallery
 * whose tiles render `action` (homepage).
 */
export function MotionLibraryPicker({
  value,
  onChange,
  action,
  initialCategory,
  allowNone,
}: {
  value?: string;
  onChange?: (id: string | undefined) => void;
  action?: (style: MotionStyle) => ReactNode;
  initialCategory?: MotionCategoryId;
  allowNone?: boolean;
}) {
  const [category, setCategory] = useState<MotionCategoryId>(initialCategory ?? getMotionStyle(value)?.category ?? "general");
  const cat = motionCategories.find((c) => c.id === category)!;
  const list = stylesIn(category);
  const selectable = Boolean(onChange);

  return (
    <div>
      <MotionCategoryTabs value={category} onChange={setCategory} />
      <p className="mt-4 text-sm text-muted" aria-live="polite">
        <span className="font-medium text-ink">{cat.name}.</span> {cat.blurb}
      </p>
      <div role={selectable ? "radiogroup" : undefined} aria-label={selectable ? `${cat.name} styles` : undefined} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {list.map((s) => {
          const on = value === s.id;
          const body = (
            <>
              <MotionStyleScene scene={s.scene} className="rounded-none" />
              <span className="flex items-start justify-between gap-2 p-3">
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-snug">{s.name}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">{s.vibe}</span>
                </span>
                {selectable && (
                  <span aria-hidden className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                )}
              </span>
              {action && <span className="mt-auto px-3 pb-3">{action(s)}</span>}
            </>
          );
          const shell = cn("flex flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised text-left transition-[border-color]", on ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong");
          return selectable ? (
            <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => onChange!(on && allowNone ? undefined : s.id)} className={cn(shell, "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]")}>
              {body}
            </button>
          ) : (
            <div key={s.id} className={shell}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}
