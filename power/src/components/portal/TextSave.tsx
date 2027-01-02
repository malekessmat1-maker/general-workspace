"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { useApi } from "./useApi";

export function TextSave({ url, field, initial, placeholder, rows = 6, label }: { url: string; field: string; initial: string; placeholder?: string; rows?: number; label: string }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { call, busy, error } = useApi();
  const dirty = value !== initial && !saved;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await call(url, "PATCH", { [field]: value });
        if (ok) {
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      }}
    >
      <label className="sr-only" htmlFor={`${field}-input`}>
        {label}
      </label>
      <textarea
        id={`${field}-input`}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
        rows={rows}
        maxLength={10000}
        placeholder={placeholder}
        className="w-full resize-y rounded-2xl border border-line bg-paper p-4 text-[14px] leading-relaxed outline-none transition focus:border-ink focus:bg-white"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[12px] text-crimson" role="alert">
          {error}
        </p>
        <button type="submit" disabled={busy || (!dirty && !error)} className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-medium text-white transition disabled:opacity-40">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : saved ? <Check className="h-3.5 w-3.5" /> : null}
          {saved ? "Saved" : error ? "Retry save" : "Save"}
        </button>
      </div>
    </form>
  );
}
