"use client";

import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

type Option<T extends string> = { id: T; label: ReactNode; hint?: ReactNode; media?: ReactNode };

type GroupProps<T extends string> = {
  legend: ReactNode;
  legendHidden?: boolean;
  options: readonly Option<T>[];
  variant?: "chip" | "tile";
  className?: string;
  listClassName?: string;
};

/**
 * Single-choice group built on native radio inputs: arrow keys, focus and
 * screen-reader semantics come for free.
 */
export function ChoiceGroup<T extends string>({
  legend,
  legendHidden,
  options,
  value,
  onChange,
  variant = "chip",
  className,
  listClassName,
}: GroupProps<T> & { /** null: nothing is chosen yet */ value: T | null; onChange: (id: T) => void }) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className={cn(legendHidden ? "sr-only" : "t-label mb-3 text-muted")}>{legend}</legend>
      <div className={cn(variant === "chip" ? "flex flex-wrap gap-2" : "grid gap-3", listClassName)}>
        {options.map((o) => (
          <ChoiceItem key={o.id} type="radio" name={name} option={o} checked={value === o.id} onChange={() => onChange(o.id)} variant={variant} />
        ))}
      </div>
    </fieldset>
  );
}

/** Multi-choice group on native checkboxes. */
export function MultiChoiceGroup<T extends string>({
  legend,
  legendHidden,
  options,
  values,
  onToggle,
  variant = "tile",
  className,
  listClassName,
}: GroupProps<T> & { values: readonly string[]; onToggle: (id: T) => void }) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className={cn(legendHidden ? "sr-only" : "t-label mb-3 text-muted")}>{legend}</legend>
      <div className={cn(variant === "chip" ? "flex flex-wrap gap-2" : "grid gap-3", listClassName)}>
        {options.map((o) => (
          <ChoiceItem key={o.id} type="checkbox" name={name} option={o} checked={values.includes(o.id)} onChange={() => onToggle(o.id)} variant={variant} />
        ))}
      </div>
    </fieldset>
  );
}

function ChoiceItem<T extends string>({
  type,
  name,
  option,
  checked,
  onChange,
  variant,
}: {
  type: "radio" | "checkbox";
  name: string;
  option: Option<T>;
  checked: boolean;
  onChange: () => void;
  variant: "chip" | "tile";
}) {
  return (
    <label
      className={cn(
        "group relative cursor-pointer select-none transition-[border-color,background-color,color] duration-200",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]",
        variant === "chip" &&
          cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem]",
            checked ? "border-ink bg-ink text-bg" : "border-line-strong text-ink hover:border-ink",
          ),
        variant === "tile" &&
          cn(
            "flex flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised",
            checked ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong",
          ),
      )}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="sr-only" />
      {variant === "tile" ? (
        <>
          {option.media}
          <span className="flex items-start justify-between gap-3 p-4">
            <span>
              <span className="block font-medium leading-snug">{option.label}</span>
              {option.hint && <span className="mt-1 block text-sm leading-snug text-muted">{option.hint}</span>}
            </span>
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center border transition-colors",
                type === "radio" ? "rounded-full" : "rounded-[4px]",
                checked ? "border-accent bg-accent text-on-accent" : "border-line-strong",
              )}
            >
              {checked && <Check className="size-3.5" strokeWidth={3} />}
            </span>
          </span>
        </>
      ) : (
        <>
          {option.media}
          {option.label}
          {option.hint && <span className={cn("text-xs", checked ? "text-bg/70" : "text-muted")}>{option.hint}</span>}
        </>
      )}
    </label>
  );
}
