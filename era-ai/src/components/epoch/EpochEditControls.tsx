"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { StockCredit } from "@/components/legal/StockCredit";
import { ChevronDown, Palette } from "lucide-react";
import { MAX_CLIPS, type EpochEditState } from "@/lib/epoch/editing";
import { resolveVideoType } from "@/lib/storage/config";
import { uploadFootage } from "@/lib/upload-footage";
import { StyleLibraryPicker } from "./StyleLibraryPicker";

const pill = "inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong disabled:opacity-60";

/**
 * Adds more takes of the same shoot (up to MAX_CLIPS clips with the main footage), uploading each as it's added. The
 * clip tray (ClipTray) shows them and sets their order; the chat sends them with the edit (`epoch`).
 */
export function addTakes(files: Iterable<File>, existing: number, setState: Dispatch<SetStateAction<EpochEditState>>): number {
  const room = Math.max(0, MAX_CLIPS - 1 - existing);
  const videos = Array.from(files).filter((f) => resolveVideoType(f.name, f.type)).slice(0, room);
  for (const file of videos) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const localUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : undefined;
    setState((s) => ({ ...s, takes: [...s.takes, { id, name: file.name, progress: 0, localUrl }] }));
    const patch = (p: Partial<EpochEditState["takes"][number]>) =>
      setState((s) => ({ ...s, takes: s.takes.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
    uploadFootage(file, (progress) => patch({ progress }))
      .then((key) => patch({ key, progress: 1 }))
      .catch((e: Error) => patch({ error: e.message || "Upload failed" }));
  }
  return videos.length;
}

/**
 * Era's engine's options in the composer (feature `editing`; never mounted otherwise): a style from the library,
 * music (auto / none), where captions go, and stock b-roll (on / off). Takes are added through the composer's attach button and shown in the
 * clip tray.
 */
export function EpochEditControls({
  state,
  setState,
  disabled,
}: {
  state: EpochEditState;
  setState: Dispatch<SetStateAction<EpochEditState>>;
  disabled?: boolean;
}) {
  const [picker, setPicker] = useState(false);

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
      <Select
        label="Stock b-roll"
        value={state.stockBroll ? "on" : "off"}
        onChange={(v) => setState((s) => ({ ...s, stockBroll: v === "on" }))}
        options={[
          ["on", "Stock b-roll: on"],
          ["off", "Stock b-roll: off"],
        ]}
      />
      {state.stockBroll ? <StockCredit className="basis-full" /> : null}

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
