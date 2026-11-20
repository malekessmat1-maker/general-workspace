"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronDown, Layers, Palette, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { MAX_CLIPS, type EpochEditState } from "@/lib/epoch/editing";
import { ACCEPT_ATTRIBUTE, resolveVideoType } from "@/lib/storage/config";
import { uploadFootage } from "@/lib/upload-footage";
import { StyleLibraryPicker } from "./StyleLibraryPicker";

const pill = "inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong disabled:opacity-60";

/**
 * Era's engine's options in the composer (feature `editing`; never mounted otherwise): a style from the library,
 * music (auto / none), where captions go, and more takes of the same shoot (up to 15 clips with the main footage),
 * each uploaded as it is added. The chat sends them with the edit (`epoch`).
 */
export function EpochEditControls({
  state,
  setState,
  hasFootage,
  disabled,
}: {
  state: EpochEditState;
  setState: Dispatch<SetStateAction<EpochEditState>>;
  /** Takes join the main footage, so they're offered once there is some. */
  hasFootage: boolean;
  disabled?: boolean;
}) {
  const [picker, setPicker] = useState(false);
  const takesRef = useRef<HTMLInputElement>(null);
  const room = MAX_CLIPS - 1 - state.takes.length;

  function addTakes(files: FileList) {
    const videos = Array.from(files).filter((f) => resolveVideoType(f.name, f.type)).slice(0, Math.max(0, room));
    for (const file of videos) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setState((s) => ({ ...s, takes: [...s.takes, { id, name: file.name, progress: 0 }] }));
      const patch = (p: Partial<EpochEditState["takes"][number]>) =>
        setState((s) => ({ ...s, takes: s.takes.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
      uploadFootage(file, (progress) => patch({ progress }))
        .then((key) => patch({ key, progress: 1 }))
        .catch((e: Error) => patch({ error: e.message || "Upload failed" }));
    }
  }

  return (
    <>
      <div className="relative">
        <button type="button" onClick={() => setPicker((v) => !v)} disabled={disabled} aria-expanded={picker} className={pill}>
          <Palette className="size-3.5 text-accent-soft" aria-hidden />
          <span className="max-w-[130px] truncate">{state.style ? state.style.name : "Style library"}</span>
          <ChevronDown className="size-3 opacity-60" aria-hidden />
        </button>
        {picker && (
          <StyleLibraryPicker
            className="absolute bottom-full start-0 mb-2"
            selectedId={state.style?.id ?? null}
            onPick={(style) => {
              setState((s) => ({ ...s, style }));
              setPicker(false);
            }}
            onClose={() => setPicker(false)}
          />
        )}
      </div>

      <Select
        label="Music"
        value={state.music}
        onChange={(v) => setState((s) => ({ ...s, music: v === "none" ? "none" : "auto" }))}
        options={[
          ["auto", "Music: auto"],
          ["none", "Music: none"],
        ]}
      />
      <Select
        label="Captions"
        value={state.placement}
        onChange={(v) => setState((s) => ({ ...s, placement: v === "top" ? "top" : v === "bottom" ? "bottom" : "auto" }))}
        options={[
          ["auto", "Captions: around the face"],
          ["top", "Captions: top"],
          ["bottom", "Captions: bottom"],
        ]}
      />

      {hasFootage && (
        <>
          <input
            ref={takesRef}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              if (e.target.files?.length) addTakes(e.target.files);
              e.target.value = "";
            }}
          />
          <button type="button" onClick={() => takesRef.current?.click()} disabled={disabled || room <= 0} className={pill} title={`Up to ${MAX_CLIPS} clips per edit`}>
            <Layers className="size-3.5 shrink-0" aria-hidden />
            <span>{state.takes.length ? `Takes: ${state.takes.length + 1}/${MAX_CLIPS}` : "Add takes"}</span>
          </button>
          {state.takes.map((t, i) => (
            <span key={t.id} className={cn("inline-flex h-8 max-w-[12rem] items-center gap-1 rounded-full border px-2.5 text-xs", t.error ? "border-danger/50 text-danger" : "border-line text-ink-2")}>
              <span className="font-mono text-[10px] text-muted">{i + 2}</span>
              <span className="truncate">{t.error ? `Failed — ${t.name}` : t.key ? t.name : `${Math.round(t.progress * 100)}% ${t.name}`}</span>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, takes: s.takes.filter((x) => x.id !== t.id) }))}
                aria-label={`Remove take ${t.name}`}
                className="flex size-5 items-center justify-center rounded-full text-muted hover:bg-surface"
              >
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {state.takes.length > 0 && (
            <label className="inline-flex h-8 items-center gap-1.5 px-1 text-xs text-ink-2">
              <input type="checkbox" checked={state.ordered} onChange={(e) => setState((s) => ({ ...s, ordered: e.target.checked }))} className="size-3.5 accent-[var(--accent)]" />
              Keep my order
            </label>
          )}
        </>
      )}
    </>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 appearance-none rounded-full border border-line bg-transparent ps-3 pe-7 text-xs text-ink-2">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-3 -translate-y-1/2 opacity-60" aria-hidden />
    </label>
  );
}
