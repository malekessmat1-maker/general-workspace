"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { ChoiceGroup, MultiChoiceGroup } from "@/components/ui/Choice";
import { ColorField } from "@/components/ui/ColorField";
import {
  captionAnimations,
  captionHighlightColors,
  captionPositions,
  captionSizes,
  captionStyles,
  captionTextColors,
  templateFor,
  type CaptionStyleId,
  wordsPerLine,
} from "@/content/captions";
import { type MotionElementId, type MotionTypeId, motionTypes } from "@/content/motion";
import { LookScene } from "@/components/looks/LookScene";
import { SpeedLine } from "@/components/ui/SpeedLine";
import { looks } from "@/content/looks";
import { defaultCustomPalette, paletteSlots, palettes } from "@/content/palettes";
import { type Brief, motionIssue, motionSelection } from "@/lib/brief";
import { cn } from "@/lib/cn";
import { comparisonScene } from "@/content/stock";
import { HoverPlay } from "@/components/previews/CaptionPlayer";
import { SampleVideo } from "@/components/previews/TemplateSample";
import { motionStyles } from "@/content/motionLibrary";
import { MotionLibraryPicker } from "@/components/motion/MotionLibraryPicker";
import { SceneMonitor } from "@/components/previews/SceneMonitor";
import { BRAND_FONTS, LOGO_TYPES, MAX_LOGO_BYTES } from "@/lib/epoch/editing";

type StepProps = { brief: Brief; set: (next: Brief) => void };

const tileGrid = "grid-cols-2 sm:grid-cols-3";

function StepIntro({ title, body }: { title: string; body: string }) {
  return (
    <div className="mb-8">
      <h2 className="t-h3" tabIndex={-1} data-step-heading>
        {title}
      </h2>
      <p className="mt-2 max-w-xl text-ink-2">{body}</p>
    </div>
  );
}

/* ── 1. Caption look ─────────────────────────────────────────────────────── */
const captionTemplateStyles = captionStyles.filter((s) => s.template);
const captionLookStyles = captionStyles.filter((s) => !s.template);

export function CaptionStyleStep({ brief, set }: StepProps) {
  const c = brief.captions;
  // A template brings its own colours and animation; everything stays editable afterwards.
  const pick = (style: CaptionStyleId) => {
    const tpl = templateFor(style);
    set({ ...brief, captions: { ...c, style, ...(tpl && { textColor: tpl.textColor, highlightColor: tpl.highlightColor, animation: tpl.animation }) } });
  };
  return (
    <>
      <StepIntro title="Pick a caption look" body="Start from a template — each one comes with a full sample edit — or pick a look. Looks show the same sentence over the same shot, so only the typography changes. Hover or select one to play it; you’ll tune colour, size and speed in step 3, templates included." />
      <ChoiceGroup
        legend="Templates · sample edits"
        variant="tile"
        listClassName="sm:grid-cols-3"
        value={c.style}
        onChange={pick}
        options={captionTemplateStyles.map((s) => {
          const tpl = templateFor(s.id)!;
          return {
            id: s.id,
            label: <TemplateLabel name={s.name} />,
            hint: s.bestFor,
            media: (
              <HoverPlay active={c.style === s.id}>
                {(playing) => (
                  <span className="relative block aspect-video overflow-hidden bg-black">
                    <SampleVideo key={tpl.sample.src} sample={tpl.sample} playing={playing} decorative />
                  </span>
                )}
              </HoverPlay>
            ),
          };
        })}
      />
      <ChoiceGroup
        className="mt-10"
        legend="Caption looks"
        variant="tile"
        listClassName={tileGrid}
        value={c.style}
        onChange={pick}
        options={captionLookStyles.map((s) => ({
          id: s.id,
          label: s.name,
          hint: s.bestFor,
          media: (
            <HoverPlay active={c.style === s.id}>
              {(playing) => (
                <SceneMonitor ratio="1/1" scene={comparisonScene} paused={!playing} className="rounded-none">
                  <CaptionPreview look={{ ...c, style: s.id, size: "m", position: "middle" }} paused={!playing} />
                </SceneMonitor>
              )}
            </HoverPlay>
          ),
        }))}
      />
    </>
  );
}

/** Name plus a small "Template" badge for ready-made caption templates. */
export function TemplateLabel({ name }: { name: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {name}
      <span className="rounded-full bg-accent/15 px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wide text-accent-ink">Template</span>
    </span>
  );
}

/* ── 2. Caption animation ────────────────────────────────────────────────── */
export function CaptionAnimationStep({ brief, set }: StepProps) {
  const c = brief.captions;
  return (
    <>
      <StepIntro title="How should the words move?" body={`${captionAnimations.length} animations, all on your chosen look, the same sentence and the same shot — so you’re only comparing the movement. Hover or select one to play it.`} />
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
            <HoverPlay active={c.animation === a.id}>
              {(playing) => (
                <SceneMonitor ratio="1/1" scene={comparisonScene} paused={!playing} className="rounded-none">
                  <CaptionPreview look={{ ...c, animation: a.id, size: "m", position: "middle" }} paused={!playing} />
                </SceneMonitor>
              )}
            </HoverPlay>
          ),
        }))}
      />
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
                {checked && <Check className="size-4" style={{ color: hex === "#12110F" ? "#fff" : "#12110F" }} strokeWidth={3} />}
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
      <StepIntro title="Colour, size, placement and speed" body="Set the text colour and the highlight that marks the spoken word, then drag the speed line to match how fast you talk. Watch the preview update as you go." />
      <div className="grid gap-10 sm:grid-cols-2">
        <SwatchPicker legend="Text colour" swatches={captionTextColors} value={c.textColor} onChange={(textColor) => patch({ textColor })} />
        <SwatchPicker legend="Highlight colour" swatches={captionHighlightColors} value={c.highlightColor} onChange={(highlightColor) => patch({ highlightColor })} />
      </div>
      <div className="mt-10 grid gap-8">
        <ChoiceGroup legend="Size" options={captionSizes.map((s) => ({ id: s.id, label: s.name }))} value={c.size} onChange={(size) => patch({ size })} />
        <ChoiceGroup legend="Position" options={captionPositions.map((s) => ({ id: s.id, label: s.name }))} value={c.position} onChange={(position) => patch({ position })} />
        <ChoiceGroup
          legend="Words on screen"
          options={wordsPerLine.map((s) => ({ id: s.id, label: s.name, hint: s.hint }))}
          value={c.wordsPerLine}
          onChange={(w) => patch({ wordsPerLine: w })}
        />
        <SpeedLine className="max-w-md" value={c.speed} onChange={(speed) => patch({ speed })} />
      </div>
    </>
  );
}

/* ── 4. Motion ───────────────────────────────────────────────────────────── */
export function MotionStep({ brief, set }: StepProps) {
  const groups = motionSelection(brief);
  const issue = motionIssue(brief);
  const toggleType = (id: MotionTypeId) => {
    const on = brief.motion.types.includes(id);
    const type = motionTypes.find((t) => t.id === id)!;
    let elements = brief.motion.elements;
    // Switching a type on for the first time starts it with one element so its group is never empty.
    if (!on && !type.elements.some((e) => elements.includes(e.id))) elements = [...elements, type.elements[0].id];
    const types = on ? brief.motion.types.filter((t) => t !== id) : [...brief.motion.types, id];
    set({ ...brief, motion: { ...brief.motion, types, elements } });
  };
  const toggle = (id: MotionElementId) => {
    const has = brief.motion.elements.includes(id);
    set({ ...brief, motion: { ...brief.motion, elements: has ? brief.motion.elements.filter((e) => e !== id) : [...brief.motion.elements, id] } });
  };
  return (
    <>
      <StepIntro
        title="Choose your motion"
        body="Select one, two or all three motion types, then the pieces you want from each. If you switch a type off, its picks are kept for when you switch it back on — but only types that are on go into your brief."
      />
      <MultiChoiceGroup
        legend="Part A — Motion types (select one or more)"
        listClassName="sm:grid-cols-3"
        values={brief.motion.types}
        onToggle={toggleType}
        options={motionTypes.map((t) => ({
          id: t.id,
          label: (
            <>
              <span className="t-label mr-2 text-accent-ink">{t.code}</span>
              {t.name}
            </>
          ),
          hint: (
            <>
              {t.summary}
              <span className="mt-1.5 block text-xs">Good for: {t.goodFor}</span>
            </>
          ),
          media: <MotionPreview element={t.elements[0].id} ratio="16/9" className="rounded-none" colors={brief.palette.colors} />,
        }))}
      />
      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {groups.length === 0 ? (
          "No motion type selected."
        ) : (
          <>
            <span className="font-medium text-ink">Selected:</span> {groups.map((g) => `${g.type.code} ${g.type.name}`).join(" + ")}
          </>
        )}
      </p>

      {groups.length === 0 ? (
        <p className="mt-10 rounded-[var(--radius-md)] border border-dashed border-line-strong p-6 text-sm text-muted">Select at least one motion type above to choose its elements.</p>
      ) : (
        groups.map((g) => (
          <MultiChoiceGroup
            key={g.type.id}
            className="mt-10"
            legend={`Part B — ${g.type.code} ${g.type.name} elements (pick one or more)`}
            listClassName="grid-cols-2 lg:grid-cols-4"
            values={brief.motion.elements}
            onToggle={toggle}
            options={g.type.elements.map((el) => ({
              id: el.id,
              label: el.name,
              hint: el.description,
              media: <MotionPreview element={el.id} ratio="16/9" className="rounded-none" colors={brief.palette.colors} />,
            }))}
          />
        ))
      )}
      {issue && (
        <p role="alert" className="mt-6 text-sm font-medium text-danger">
          {issue}
        </p>
      )}

      <fieldset className="mt-12">
        <legend className="t-label mb-2 text-muted">Part C — Motion style (optional)</legend>
        <p className="mb-5 max-w-2xl text-sm text-muted">
          {motionStyles.length} styles for every kind of video. Switch category to find your field, or start with General. Tap a selected style again to clear it and let Era choose.
        </p>
        <MotionLibraryPicker value={brief.motion.styleId} onChange={(styleId) => set({ ...brief, motion: { ...brief.motion, styleId } })} allowNone />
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
        onChange={(lookId) => set({ ...brief, lookId: lookId || undefined } as Brief)}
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
          ...palettes.map((p) => ({
            id: p.id,
            label: p.name,
            hint: p.mood,
            media: <Swatches colors={p.colors} />,
          })),
          {
            id: "custom" as const,
            label: "Custom",
            hint: "Your brand’s exact colours",
            media: <Swatches colors={isCustom ? brief.palette.colors : defaultCustomPalette} dashed={!isCustom} />,
          },
        ]}
      />
      {isCustom && (
        <fieldset className="frame mt-8 bg-raised p-5">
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

/* ── Brand (optional): logo and fonts ─────────────────────────────────────── */
export function BrandStep({ brief, set }: StepProps) {
  const fileId = useId();
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const brand = brief.brand ?? {};
  const update = (next: NonNullable<Brief["brand"]>) => set({ ...brief, brand: next });
  async function upload(file: File) {
    if (!LOGO_TYPES[file.type]) return setState({ busy: false, error: "Use a PNG, JPEG or WebP image." });
    if (file.size > MAX_LOGO_BYTES) return setState({ busy: false, error: "That image is too large (2 MB at most)." });
    setState({ busy: true, error: null });
    try {
      const res = await fetch("/api/dna/logo", { method: "POST", headers: { "Content-Type": file.type }, body: file });
      const data = (await res.json().catch(() => ({}))) as { logoKey?: string; error?: string };
      if (!res.ok || !data.logoKey) throw new Error(res.status === 401 ? "Log in to add your logo." : (data.error ?? "The logo couldn't be uploaded."));
      update({ ...brand, logoKey: data.logoKey });
      setState({ busy: false, error: null });
    } catch (err) {
      setState({ busy: false, error: (err as Error).message });
    }
  }
  const fontSelect = (label: string, value: string | undefined, onChange: (v: string | undefined) => void) => (
    <label className="flex flex-col gap-1.5">
      <span className="t-label text-muted">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="h-11 rounded-[var(--radius-sm)] border border-line-strong bg-raised px-3 text-[0.9375rem]"
      >
        <option value="">Era’s choice</option>
        {BRAND_FONTS.map((f) => (
          <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <StepIntro title="Your brand (optional)" body="Add your logo and pick your fonts. Era puts them on every edit with your colours. Skip this step to let Era choose." />
      <fieldset className="frame bg-raised p-5">
        <legend className="t-label px-1 text-muted">Logo</legend>
        <div className="flex flex-wrap items-center gap-4">
          {brand.logoKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- the creator's own private logo, served by Era
            <img src={`/api/dna/logo?key=${encodeURIComponent(brand.logoKey)}`} alt="Your logo" className="h-16 w-auto max-w-40 rounded bg-surface object-contain p-1" />
          ) : (
            <span className="grid h-16 w-28 place-items-center rounded border border-dashed border-line-strong text-xs text-muted">No logo</span>
          )}
          <label htmlFor={fileId} className="inline-flex h-10 cursor-pointer items-center rounded-full border border-line-strong px-4 text-sm hover:border-ink">
            {state.busy ? "Uploading…" : brand.logoKey ? "Replace logo" : "Upload logo"}
          </label>
          <input id={fileId} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={state.busy}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          {brand.logoKey && (
            <button type="button" onClick={() => update({ ...brand, logoKey: undefined })} className="text-sm text-muted underline underline-offset-4">Remove</button>
          )}
        </div>
        {state.error && <p role="alert" className="mt-3 text-sm text-red-500">{state.error}</p>}
        <p className="mt-3 text-xs text-muted">PNG, JPEG or WebP, up to 2 MB. A transparent PNG looks best.</p>
      </fieldset>
      <fieldset className="frame mt-6 bg-raised p-5">
        <legend className="t-label px-1 text-muted">Fonts</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {fontSelect("Headings", brand.fontFamily, (v) => update({ ...brand, fontFamily: v as NonNullable<Brief["brand"]>["fontFamily"] }))}
          {fontSelect("Body text", brand.bodyFont, (v) => update({ ...brand, bodyFont: v as NonNullable<Brief["brand"]>["bodyFont"] }))}
        </div>
      </fieldset>
      <p className="mt-6 text-sm text-ink-2">Your brand colours are the palette you picked in the step before.</p>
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
