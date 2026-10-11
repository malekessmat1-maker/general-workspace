"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";

const HEX = /^#?[0-9a-fA-F]{6}$/;

/** Native colour picker paired with an editable hex field. */
export function ColorField({ label, value, onChange, className }: { label: string; value: string; onChange: (hex: string) => void; className?: string }) {
  const id = useId();
  const [text, setText] = useState(value.toUpperCase());
  const invalid = !HEX.test(text);

  useEffect(() => {
    // Keep the text box in sync when the value changes elsewhere (picker, preset).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(value.toUpperCase());
  }, [value]);

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <label htmlFor={`${id}-picker`} className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-[var(--radius-sm)] border border-line-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]" style={{ background: value }}>
        <span className="sr-only">{label} colour picker</span>
        <input id={`${id}-picker`} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <div className="min-w-0 flex-1">
        <label htmlFor={`${id}-hex`} className="t-label block text-muted">
          {label}
        </label>
        <input
          id={`${id}-hex`}
          value={text}
          inputMode="text"
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-err` : undefined}
          onChange={(e) => {
            const next = e.target.value.trim();
            setText(next);
            if (HEX.test(next)) onChange((next.startsWith("#") ? next : `#${next}`).toUpperCase());
          }}
          className={cn("mt-1 w-full max-w-[8.5rem] rounded-[var(--radius-xs)] border bg-raised px-2 py-1.5 font-mono text-sm uppercase", invalid ? "border-danger" : "border-line")}
        />
        {invalid && (
          <p id={`${id}-err`} className="mt-1 text-xs text-danger">
            Use 6 hex digits, e.g. #FF5A1F
          </p>
        )}
      </div>
    </div>
  );
}
