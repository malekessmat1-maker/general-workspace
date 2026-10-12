"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import { Monitor } from "@/components/previews/Monitor";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { TemplatePicker } from "@/components/templates/TemplatePicker";
import { TemplatePreview } from "@/components/templates/TemplatePreview";
import { ChoiceGroup } from "@/components/ui/Choice";
import { ColorField } from "@/components/ui/ColorField";
import {
  captionAnimations,
  captionHighlightColors,
  captionPositions,
  captionSizes,
  captionStyles,
  captionTextColors,
  wordsPerLine,
} from "@/content/captions";
import { type MotionElementId, type MotionTypeId, motionTypes } from "@/content/motion";
import { LookScene } from "@/components/looks/LookScene";
import { looks } from "@/content/looks";
import { defaultCustomPalette, paletteSlots, palettes } from "@/content/palettes";
import { getTemplate } from "@/content/templates";
import { type Brief, orderTypes } from "@/lib/brief";
import { cn } from "@/lib/cn";

type StepProps = { brief: Brief; set: (next: Brief) => void };

const tileGrid = "grid-cols-2 md:grid-cols-3";

function StepIntro({ title, body }: { title: string; body: string }) {
  return (
    <div className="mb-8">
      <h2 className="t-h2 outline-none" tabIndex={-1} data-step-heading>
        {title}
      </h2>
      <p className="mt-3 max-w-xl text-ink-2">{body}</p>
    </div>
  );
}

/* ── 1. Caption look ─────────────────────────────────────────────────────── */
export function CaptionStyleStep({ brief, set }: StepProps) {
  const c = brief.captions;
  return (
    <>
      <StepIntro
        title="Pick a caption look"
        body="Every look plays the same line over the same shot, so you’re comparing type, not footage. Colour and size come in step 3."
      />
      <ChoiceGroup
        legend="Caption look"
        legendHidden
        variant="tile"
        listClassName={tileGrid}
        value={c.style}
        onChange={(style) => set({ ...brief, captions: { ...c, style } })}
        options={captionStyles.map((s) => ({
          id: s.id,
          label: s.name,
          hint: s.bestFor,
          media: (
            <Monitor ratio="4/5" videoPaused={c.style !== s.id} className="rounded-none">
              <CaptionPreview look={{ ...c, style: s.id, size: "m", position: "bottom" }} />
            </Monitor>
          ),
        }))}
      />
    </>
  );
}

/* ── 2. Caption animation ────────────────────────────────────────────────── */
export function CaptionAnimationStep({ brief, set }: StepProps) {
  const c = brief.captions;
  const chosen = captionAnimations.find((a) => a.id === c.animation)!;
  return (
    <>
      <StepIntro
        title="How should the words move?"
        body={`${captionAnimations.length} animations, each shown with your ${captionStyles.find((s) => s.id === c.style)!.name} look on the same shot. What you see is the motion spec our editors build to.`}
      />
      <ChoiceGroup
        legend="Caption animation"
        legendHidden
        variant="tile"
        listClassName={tileGrid}
        value={c.animation}
        onChange={(animation) => set({ ...brief, captions: { ...c, animation } })}
        options={captionAnimations.map((a) => ({
          id: a.id,
          label: a.name,
          hint: a.description,
          media: (
            <Monitor ratio="4/5" videoPaused={c.animation !== a.id} className="rounded-none">
              <CaptionPreview look={{ ...c, animation: a.id, size: "m", position: "middle" }} />
            </Monitor>
          ),
        }))}
      />
      <p className="mt-6 rounded-[var(--radius-sm)] border border-line bg-surface px-4 py-3 text-sm text-ink-2">
        <span className="font-medium text-ink">{chosen.name} spec:</span> {chosen.timing}
      </p>
    </>
  );
}

/* ── 3. Colour & size ────────────────────────────────────────────────────── */
function SwatchPicker({ legend, swatches, value, onChange }: { legend: string; swatches: readonly string[]; value: string; onChange: (hex: string) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="t-label mb-3 text-muted">{legend}</legend>
      <div className="flex flex-wrap items-center gap-3">
        {swatches.map((hex) => {
          const checked = hex.toUpperCase() === value.toUpperCase();
          return (
            <label key={hex} className="relative cursor-pointer rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]">
              <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onChange(hex)} />
              <span className="sr-only">{hex}</span>
              <span
                aria-hidden
                className={cn("flex size-11 items-center justify-center rounded-full border-2 transition-transform", checked ? "scale-110 border-ink" : "border-line-strong hover:scale-105")}
                style={{ background: hex }}
              >
                {checked && <Check className="size-4" style={{ color: hex === "#171B18" ? "#fff" : "#171B18" }} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
      <ColorField label="Custom" value={value} onChange={onChange} className="mt-4" />
    </fieldset>
  );
}

export function ColorSizeStep({ brief, set }: StepProps) {
  const c = brief.captions;
  const patch = (p: Partial<Brief["captions"]>) => set({ ...brief, captions: { ...c, ...p } });
  return (
    <>
      <StepIntro title="Colour, size and placement" body="Set the text colour and the highlight that marks the spoken word. The preview updates as you go." />
      <div className="grid gap-10 sm:grid-cols-2">
        <SwatchPicker legend="Text colour" swatches={captionTextColors} value={c.textColor} onChange={(textColor) => patch({ textColor })} />
        <SwatchPicker legend="Highlight colour" swatches={captionHighlightColors} value={c.highlightColor} onChange={(highlightColor) => patch({ highlightColor })} />
      </div>
      <div className="mt-10 grid gap-8">
        <ChoiceGroup legend="Size" options={captionSizes.map((s) => ({ id: s.id, label: s.name }))} value={c.size} onChange={(size) => patch({ size })} />
        <ChoiceGroup legend="Position" options={captionPositions.map((s) => ({ id: s.id, label: s.name }))} value={c.position} onChange={(position) => patch({ position })} />
        <ChoiceGroup legend="Words on screen" options={wordsPerLine.map((s) => ({ id: s.id, label: s.name, hint: s.hint }))} value={c.wordsPerLine} onChange={(w) => patch({ wordsPerLine: w })} />
      </div>
    </>
  );
}

/* ── 4. Motion ───────────────────────────────────────────────────────────── */
const typeSample: Record<MotionTypeId, string> = { type1: "podcast-studio-cut", type2: "finance-explainer", type3: "city-creator" };

export function MotionStep({ brief, set }: StepProps) {
  const selected = brief.motion.types;
  const [hovered, setHovered] = useState<MotionElementId | null>(null);

  const toggleType = (id: MotionTypeId) => {
    const has = selected.includes(id);
    const type = motionTypes.find((t) => t.id === id)!;
    const types = has ? selected.filter((t) => t !== id) : orderTypes([...selected, id]);
    // Adding a type pre-selects its first element so the brief stays valid; removing one drops its elements.
    const elements = has
      ? brief.motion.elements.filter((e) => !type.elements.some((x) => x.id === e))
      : [...brief.motion.elements, type.elements[0].id];
    set({ ...brief, motion: { ...brief.motion, types, elements } });
  };
  const toggleElement = (id: MotionElementId) => {
    const has = brief.motion.elements.includes(id);
    set({ ...brief, motion: { ...brief.motion, elements: has ? brief.motion.elements.filter((e) => e !== id) : [...brief.motion.elements, id] } });
  };

  return (
    <>
      <StepIntro
        title="Choose your motion"
        body="Combine as many motion types as your edit needs — pop-ups over a talking head, a full-motion chart in the middle, hybrid graphics in the shot. Then pick the pieces for each."
      />

      {/* Part A — types (multi-select) */}
      <fieldset>
        <legend className="t-label mb-4 text-muted">Part A — Motion types · select one or more</legend>
        <div className="grid gap-4 md:grid-cols-3">
          {motionTypes.map((t) => {
            const checked = selected.includes(t.id);
            const sample = getTemplate(typeSample[t.id])!;
            return (
              <label
                key={t.id}
                className={cn(
                  "group flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised transition-[border-color,box-shadow] duration-200",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]",
                  checked ? "border-accent shadow-[0_0_0_1px_var(--accent),var(--shadow-lift)]" : "border-line hover:border-line-strong hover:shadow-[var(--shadow-lift)]",
                )}
              >
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleType(t.id)} aria-describedby={`${t.id}-summary`} />
                <TemplatePreview template={sample} playing={checked} ratio="4/5" />
                <span className="flex flex-1 flex-col p-4">
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="t-label text-highlight-ink">{t.code}</span>
                      <span className="mt-1 block text-lg font-semibold tracking-[-0.02em]">{t.name}</span>
                    </span>
                    <span aria-hidden className={cn("mt-1 flex size-6 shrink-0 items-center justify-center rounded-[6px] border transition-[background-color,border-color,transform] duration-200", checked ? "scale-105 border-accent bg-accent text-on-accent" : "border-line-strong")}>
                      {checked && <Check className="size-4" strokeWidth={3} />}
                    </span>
                  </span>
                  <span id={`${t.id}-summary`} className="mt-2 text-sm leading-snug text-ink-2">{t.summary}</span>
                  <span className="mt-3 text-xs leading-snug text-muted">
                    <span className="font-medium text-ink-2">Good for:</span> {t.goodFor}
                  </span>
                  <span className="mt-3 text-xs text-muted">Example: {sample.name}</span>
                </span>
              </label>
            );
          })}
        </div>
        {selected.length === 0 && <p className="mt-3 text-sm text-danger" role="alert">Select at least one motion type.</p>}
      </fieldset>

      {/* Part B — elements, grouped by selected type */}
      {selected.length > 0 && (
        <div className="mt-12 space-y-10">
          <p className="t-label text-muted">Part B — Elements · pick at least one for each type</p>
          {motionTypes
            .filter((t) => selected.includes(t.id))
            .map((t) => {
              const count = t.elements.filter((e) => brief.motion.elements.includes(e.id)).length;
              return (
                <fieldset key={t.id}>
                  <legend className="mb-4 flex w-full items-baseline justify-between gap-4">
                    <span className="text-lg font-semibold tracking-[-0.02em]">
                      <span className="t-label mr-2 text-highlight-ink">{t.code}</span>
                      {t.name}
                    </span>
                    <span className={cn("font-mono text-xs", count ? "text-muted" : "text-danger")}>{count ? `${count} selected` : "Pick at least one"}</span>
                  </legend>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {t.elements.map((el) => {
                      const checked = brief.motion.elements.includes(el.id);
                      return (
                        <label
                          key={el.id}
                          onPointerEnter={() => setHovered(el.id)}
                          onPointerLeave={() => setHovered(null)}
                          className={cn(
                            "flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-md)] border bg-raised transition-[border-color,box-shadow] duration-200",
                            "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]",
                            checked ? "border-accent shadow-[0_0_0_1px_var(--accent)]" : "border-line hover:border-line-strong",
                          )}
                        >
                          <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleElement(el.id)} onFocus={() => setHovered(el.id)} onBlur={() => setHovered(null)} />
                          <MotionPreview element={el.id} ratio="4/5" className="rounded-none" colors={brief.palette.colors} paused={!checked && hovered !== el.id} />
                          <span className="flex items-start justify-between gap-2 p-3">
                            <span>
                              <span className="block text-sm font-medium leading-snug">{el.name}</span>
                              <span className="mt-1 block text-xs leading-snug text-muted">{el.description}</span>
                            </span>
                            <span aria-hidden className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors", checked ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
                              {checked && <Check className="size-3.5" strokeWidth={3} />}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
        </div>
      )}

      <fieldset className="mt-14">
        <legend className="t-label mb-2 text-muted">Part C — Template (optional)</legend>
        <p className="mb-5 max-w-2xl text-sm text-muted">
          Start from a finished composition that uses your motion types, or let Era choose one for your footage. Select a chosen template again to clear it.
        </p>
        <TemplatePicker value={brief.motion.styleId} onChange={(styleId) => set({ ...brief, motion: { ...brief.motion, styleId } })} types={selected} allowNone />
      </fieldset>
    </>
  );
}

/* ── 5. Look ─────────────────────────────────────────────────────────────── */
export function LookStep({ brief, set }: StepProps) {
  return (
    <>
      <StepIntro title="Pick a look" body="A look is the whole visual language of the motion — texture, type and pacing. Every one below is playing live." />
      <ChoiceGroup
        legend="Look"
        legendHidden
        variant="tile"
        listClassName="grid-cols-1 sm:grid-cols-2"
        value={brief.lookId ?? ""}
        onChange={(lookId) => set({ ...brief, lookId: (lookId || undefined) as Brief["lookId"] })}
        options={[
          ...looks.map((l) => ({ id: l.id as string, label: l.name, hint: l.vibe, media: <LookScene id={l.id} /> })),
          { id: "", label: "Let Era choose", hint: "We’ll match a look to your content and palette." },
        ]}
      />
    </>
  );
}

/* ── 6. Palette ──────────────────────────────────────────────────────────── */
export function PaletteStep({ brief, set }: StepProps) {
  const isCustom = brief.palette.id === "custom";
  const choose = (id: Brief["palette"]["id"]) => {
    if (id === "custom") {
      set({ ...brief, palette: { id, colors: isCustom ? brief.palette.colors : [...defaultCustomPalette] } });
    } else {
      const p = palettes.find((x) => x.id === id)!;
      set({ ...brief, palette: { id, colors: [...p.colors] } });
    }
  };
  const setSlot = (i: number, hex: string) => {
    const colors = [...brief.palette.colors] as Brief["palette"]["colors"];
    colors[i] = hex;
    set({ ...brief, palette: { id: "custom", colors } });
  };

  return (
    <>
      <StepIntro title="Pick your colour palette" body="Your graphics, stickers, charts and titles are built from these four colours. Choose a preset or enter your brand colours." />
      <ChoiceGroup
        legend="Palette"
        legendHidden
        variant="tile"
        listClassName={tileGrid}
        value={brief.palette.id}
        onChange={choose}
        options={[
          ...palettes.map((p) => ({ id: p.id, label: p.name, hint: p.mood, media: <Swatches colors={p.colors} /> })),
          { id: "custom" as const, label: "Custom", hint: "Your brand’s exact colours", media: <Swatches colors={isCustom ? brief.palette.colors : defaultCustomPalette} dashed={!isCustom} /> },
        ]}
      />
      {isCustom && (
        <fieldset className="card mt-8 p-5">
          <legend className="t-label px-1 text-muted">Custom colours</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {paletteSlots.map((slot, i) => (
              <ColorField key={slot} label={slot} value={brief.palette.colors[i]} onChange={(hex) => setSlot(i, hex)} />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

function Swatches({ colors, dashed }: { colors: readonly string[]; dashed?: boolean }) {
  return (
    <span className={cn("flex h-20", dashed && "opacity-60")} aria-hidden>
      {colors.map((c, i) => (
        <span key={i} className="flex-1" style={{ background: c }} />
      ))}
    </span>
  );
}

export type { CaptionLook };
