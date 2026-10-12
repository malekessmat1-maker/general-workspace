"use client";

import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { ColorField } from "@/components/ui/ColorField";
import { getLook, looks } from "@/content/looks";
import { templateCategories, templatesIn } from "@/content/templates";
import { palettes } from "@/content/palettes";
import { cn } from "@/lib/cn";

export type Customization = {
  lookId: string | null;
  colors: { primary: string; secondary: string; accent: string } | null;
  motionStyleId: string | null;
  visuals: "graphics" | "mixed";
  narration: boolean | undefined;
  music: boolean | undefined;
};

export const emptyCustomization = (lookId: string | null = null): Customization => ({
  lookId,
  colors: null,
  motionStyleId: null,
  visuals: "graphics",
  narration: undefined,
  music: undefined,
});

/**
 * Optional fine-tuning before a video is made: colours, look, motion style and
 * sound. Every field can be left on "let VIVI choose".
 */
export function CustomizePanel({ initial, multiScene, onDone, onSkip }: { initial: Customization; multiScene: boolean; onDone: (c: Customization) => void; onSkip: () => void }) {
  const [c, setC] = useState(initial);
  const [paletteId, setPaletteId] = useState<string | null>(null);
  const set = (patch: Partial<Customization>) => setC((v) => ({ ...v, ...patch }));
  const tri = (v: boolean | undefined) => (v === undefined ? "auto" : v ? "on" : "off");
  const fromTri = (v: string) => (v === "auto" ? undefined : v === "on");
  const select = "h-10 w-full rounded-xl border border-line-strong bg-raised px-3 text-sm";

  return (
    <div className="mt-3 rounded-2xl border border-line-strong bg-raised p-4 sm:p-5">
      <fieldset>
        <legend className="t-label text-muted">Colours</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setPaletteId(null); set({ colors: null }); }} aria-pressed={!c.colors} className={cn("h-9 rounded-full border px-3 text-sm", !c.colors ? "border-ink bg-ink text-bg" : "border-line hover:border-line-strong")}>
            Let VIVI choose
          </button>
          {palettes.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={paletteId === p.id}
              onClick={() => { setPaletteId(p.id); set({ colors: { primary: p.colors[0], secondary: p.colors[1], accent: p.colors[3] } }); }}
              className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm", paletteId === p.id ? "border-ink" : "border-line hover:border-line-strong")}
              title={p.mood}
            >
              <span className="flex -space-x-1" aria-hidden>
                {p.colors.map((col) => <span key={col} className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: col }} />)}
              </span>
              {p.name}
            </button>
          ))}
        </div>
        {c.colors && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <ColorField label="Main" value={c.colors.primary} onChange={(v) => { setPaletteId(null); set({ colors: { ...c.colors!, primary: v } }); }} />
            <ColorField label="Second" value={c.colors.secondary} onChange={(v) => { setPaletteId(null); set({ colors: { ...c.colors!, secondary: v } }); }} />
            <ColorField label="Accent" value={c.colors.accent} onChange={(v) => { setPaletteId(null); set({ colors: { ...c.colors!, accent: v } }); }} />
          </div>
        )}
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="t-label text-muted">Look</span>
          <select className={cn(select, "mt-2")} value={c.lookId ?? ""} onChange={(e) => set({ lookId: e.target.value || null })}>
            <option value="">Let VIVI choose</option>
            {looks.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.bestFor}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="t-label text-muted">Motion template</span>
          <select className={cn(select, "mt-2")} value={c.motionStyleId ?? ""} onChange={(e) => set({ motionStyleId: e.target.value || null })}>
            <option value="">Let VIVI choose</option>
            {/* Prompt-only videos are full motion, so only code-drawn (no-footage) templates apply here. */}
            {templateCategories.map((cat) => {
              const list = templatesIn(cat.id).filter((t) => t.media === "graphic");
              return list.length ? (
                <optgroup key={cat.id} label={cat.name}>
                  {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        {multiScene && (
          <>
            <label className="block text-sm">
              <span className="t-label text-muted">Visuals</span>
              <select className={cn(select, "mt-2")} value={c.visuals} onChange={(e) => set({ visuals: e.target.value as Customization["visuals"] })}>
                <option value="graphics">Motion graphics only</option>
                <option value="mixed">Add AI footage where it fits</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="t-label text-muted">Voiceover</span>
                <select className={cn(select, "mt-2")} value={tri(c.narration)} onChange={(e) => set({ narration: fromTri(e.target.value) })}>
                  <option value="auto">Auto</option><option value="on">On</option><option value="off">Off</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="t-label text-muted">Music</span>
                <select className={cn(select, "mt-2")} value={tri(c.music)} onChange={(e) => set({ music: fromTri(e.target.value) })}>
                  <option value="auto">Auto</option><option value="on">On</option><option value="off">Off</option>
                </select>
              </label>
            </div>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onSkip} className="h-10 rounded-full px-4 text-sm text-ink-2 hover:bg-surface">Skip — use my prompt only</button>
        <button type="button" onClick={() => onDone(c)} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent">
          <Sparkles className="size-4" aria-hidden /> Make my video
        </button>
      </div>
    </div>
  );
}

export function CustomizationSummary({ c }: { c: Customization }) {
  const look = getLook(c.lookId);
  const bits = [look?.name, c.motionStyleId ? "motion template" : null, c.colors ? "your colours" : null].filter(Boolean);
  if (!bits.length) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <Check className="size-3.5 text-success" aria-hidden /> Customised: {bits.join(" · ")}
      {c.colors && (
        <span className="ml-1 flex -space-x-1" aria-hidden>
          {[c.colors.primary, c.colors.secondary, c.colors.accent].map((col, i) => <span key={i} className="size-3 rounded-full ring-1 ring-black/10" style={{ background: col }} />)}
        </span>
      )}
    </p>
  );
}
