"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import type { MotionTypeId } from "@/content/motion";
import { type Template, type TemplateCategoryId, getTemplate, templateCategories, templates } from "@/content/templates";
import { cn } from "@/lib/cn";
import { TemplatePreview } from "./TemplatePreview";

/**
 * Pick one template (radio semantics). Optionally limited to templates that
 * demonstrate the selected motion types. Category counts are computed from the
 * same list that is shown, so they are always accurate.
 */
export function TemplatePicker({
  value,
  onChange,
  types,
  allowNone,
}: {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  types?: readonly MotionTypeId[];
  allowNone?: boolean;
}) {
  const pool = useMemo(() => (types?.length ? templates.filter((t) => t.types.some((x) => types.includes(x))) : templates), [types]);
  const cats = useMemo(() => templateCategories.map((c) => ({ ...c, count: pool.filter((t) => t.category === c.id).length })).filter((c) => c.count > 0), [pool]);
  const [category, setCategory] = useState<TemplateCategoryId | "all">(getTemplate(value)?.category ?? "all");
  const list = category === "all" ? pool : pool.filter((t) => t.category === category);
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <div>
      <div role="tablist" aria-label="Template categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {[{ id: "all" as const, name: "All", count: pool.length }, ...cats].map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={category === c.id}
            onClick={() => setCategory(c.id)}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
              category === c.id ? "border-accent bg-accent text-on-accent" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink",
            )}
          >
            {c.name}
            <span className={cn("font-mono text-[11px]", category === c.id ? "text-on-accent/70" : "text-muted")}>{c.count}</span>
          </button>
        ))}
      </div>

      <div role="radiogroup" aria-label="Templates" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {allowNone && (
          <TemplateOption
            selected={!value}
            onSelect={() => onChange(undefined)}
            title="Let Era choose"
            detail="We match a template to your footage and palette."
          />
        )}
        {list.map((t) => (
          <TemplateOption
            key={t.id}
            template={t}
            selected={value === t.id}
            playing={value === t.id || hovered === t.id}
            onHover={(on) => setHovered(on ? t.id : null)}
            onSelect={() => onChange(value === t.id && allowNone ? undefined : t.id)}
            title={t.name}
            detail={t.description}
          />
        ))}
      </div>
    </div>
  );
}

function TemplateOption({
  template,
  selected,
  playing,
  onHover,
  onSelect,
  title,
  detail,
}: {
  template?: Template;
  selected: boolean;
  playing?: boolean;
  onHover?: (on: boolean) => void;
  onSelect: () => void;
  title: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
      className={cn(
        "group flex flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised text-left transition-[border-color,box-shadow] duration-200",
        selected ? "border-accent shadow-[0_0_0_1px_var(--accent),var(--shadow-lift)]" : "border-line hover:border-line-strong hover:shadow-[var(--shadow-lift)]",
      )}
    >
      {template ? (
        <TemplatePreview template={template} playing={playing} ratio="4/5" />
      ) : (
        <span className="flex aspect-[4/5] items-center justify-center bg-surface px-6 text-center font-serif text-2xl text-ink-2">Era’s choice</span>
      )}
      <span className="flex items-start justify-between gap-3 p-3.5">
        <span className="min-w-0">
          <span className="block text-[0.9375rem] font-medium leading-snug">{title}</span>
          <span className="mt-1 line-clamp-2 block text-[0.8125rem] leading-snug text-muted">{detail}</span>
        </span>
        <span aria-hidden className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-200", selected ? "scale-110 border-accent bg-accent text-on-accent" : "border-line-strong")}>
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}
