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
}: GroupProps<T> & { value: T; onChange: (id: T) => void }) {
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
        "group relative cursor-pointer select-none transition-[border-color,background-color,color,box-shadow] duration-200",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]",
        variant === "chip" &&
          cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem]",
            checked ? "border-accent bg-accent text-on-accent" : "border-line-strong text-ink hover:border-ink",
          ),
        variant === "tile" &&
          cn(
            "flex flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised",
            checked ? "border-accent shadow-[0_0_0_1px_var(--accent),var(--shadow-lift)]" : "border-line hover:border-line-strong hover:shadow-[var(--shadow-lift)]",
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
                "mt-0.5 flex size-5 shrink-0 items-center justify-center border transition-[background-color,border-color,transform] duration-200",
                type === "radio" ? "rounded-full" : "rounded-[4px]",
                checked ? "scale-110 border-accent bg-accent text-on-accent" : "border-line-strong",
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
          {option.hint && <span className={cn("text-xs", checked ? "text-on-accent/75" : "text-muted")}>{option.hint}</span>}
        </>
      )}
    </label>
  );
}
