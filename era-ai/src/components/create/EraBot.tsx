"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Sparkles, Volume2, Wand2, X } from "lucide-react";
import { samples } from "@/content/samples";
import { cn } from "@/lib/cn";
import { SFX_ACCEPT } from "@/lib/storage/config";

export type BrollChoice = "no" | "yes" | "uploads_only";

export const MOTION_GRAPHIC_OPTIONS = [
  { id: "cinema_short_film", label: "Cinematic AI Short Film", detail: "4-shot cinematic screenplay arc with photorealistic visuals & 35mm optical rigs" },
  { id: "simple_cards", label: "3D Glass UI Cards", detail: "3D perspective glassmorphic SaaS & metric cards [primitive:ui_card]" },
  { id: "kinetic_type", label: "Kinetic Word Slam", detail: "Brutalist rhythmic word slams & velocity trails [primitive:kinetic_slam]" },
  { id: "animated_stats", label: "Animated Charts & KPIs", detail: "Spring-physics bar charts, growth curves & counters [primitive:chart]" },
  { id: "timeline_flow", label: "Workflow Timeline", detail: "Connected multi-step roadmap nodes & laser beam [primitive:timeline]" },
  { id: "code_terminal", label: "Developer Terminal", detail: "Live typing macOS CLI terminal executing commands [primitive:terminal]" },
  { id: "lower_thirds", label: "Lower Thirds & Callouts", detail: "Editorial name plates, chapter bars & floating tags" },
  { id: "full_stage", label: "Full Animated Stage", detail: "Complete code-driven motion graphics canvas" },
  { id: "none", label: "None (Captions Only)", detail: "Just clean cuts and timed captions" },
] as const;

export const CINEMA_CAMERA_OPTIONS = [
  { id: "camera:crash_zoom", label: "Crash Zoom", hint: "Aggressive focal-length snap zoom with motion blur" },
  { id: "camera:dolly_in", label: "Cinema Dolly In", hint: "Smooth 35mm dolly push-in" },
  { id: "camera:parallax_3d", label: "3D Parallax Rig", hint: "Multi-plane 2.5D depth camera orbit" },
  { id: "camera:handheld", label: "Handheld Verite", hint: "Organic 24fps camera shake & drift" },
  { id: "camera:dutch_tilt", label: "Dutch Roll", hint: "Dynamic editorial angled camera roll" },
  { id: "camera:speed_ramp", label: "Speed Ramp", hint: "Fast whip entry -> slow-mo hold -> fast exit" },
] as const;
export const HIGGSFIELD_CAMERA_OPTIONS = CINEMA_CAMERA_OPTIONS;

export const OPTICAL_VFX_OPTIONS = [
  { id: "vfx:halation", label: "35mm Halation", hint: "Kodak Vision3 red-orange highlight bloom" },
  { id: "vfx:anamorphic", label: "Anamorphic Flare", hint: "Horizontal cyan cinema lens streak & oval bokeh" },
  { id: "vfx:chromatic", label: "Chromatic RGB", hint: "Optical lens edge dispersion & refraction" },
  { id: "vfx:crt_vhs", label: "CRT / VHS Tape", hint: "Retro phosphor scanlines & tracking grit" },
] as const;
export const HIGGSFIELD_VFX_OPTIONS = OPTICAL_VFX_OPTIONS;

export const CAPTION_TEMPLATE_OPTIONS = [
  { id: "Vu Blue", label: "Vu Blue", hint: "Electric blue active word" },
  { id: "Vu Yellow", label: "Vu Yellow", hint: "Heavy condensed yellow pop" },
  { id: "Clean Pop", label: "Clean Pop", hint: "Rounded sans scale-up" },
  { id: "Karaoke", label: "Karaoke", hint: "Full line colour fill" },
  { id: "Vu Glow", label: "Vu Glow", hint: "Soft white cinema glow" },
  { id: "Minimal", label: "Minimal", hint: "Clean editorial lowercase" },
  { id: "None", label: "No Captions", hint: "Disable on-screen captions" },
] as const;

export const TRANSITION_OPTIONS = [
  { id: "film_burn", label: "Film Burn", hint: "Warm 35mm amber light leak" },
  { id: "glitch", label: "Glitch", hint: "RGB split & digital slice" },
  { id: "whip_pan", label: "Whip Pan", hint: "Fast directional blur slide" },
  { id: "flash", label: "Flash Cut", hint: "Crisp white shutter hit" },
  { id: "zoom_punch", label: "Zoom Punch", hint: "Elastic scale slam" },
  { id: "dissolve", label: "Dissolve", hint: "Smooth cross-fade" },
] as const;

export const SFX_PACK_OPTIONS = [
  { id: "whoosh_hit", label: "Whoosh & Sub Hits", hint: "Real whooshes, punchy hits, ka-chings on money lines" },
  { id: "ui_pops", label: "Tactile UI Pops", hint: "Real clicks, pops & notification dings" },
  { id: "cinematic_risers", label: "Cinematic Risers", hint: "Slow whooshes, booms, braams & sub drops" },
  { id: "glitch_sfx", label: "Glitch & Cyber SFX", hint: "Glitches, digital beeps & tape rewinds" },
  { id: "none", label: "Mute / No SFX", hint: "Keep only original audio & music" },
] as const;

export type EraBotProps = {
  prompt: string;
  brollMode: BrollChoice;
  onBrollModeChange: (v: BrollChoice) => void;
  motionStyle: string;
  onMotionStyleChange: (v: string) => void;
  captionTemplate: string;
  onCaptionTemplateChange: (v: string) => void;
  transitions: string[];
  onTransitionsChange: (v: string[]) => void;
  sfxPack: string;
  onSfxPackChange: (v: string) => void;
  customSfxName?: string | null;
  onUploadCustomSfx?: (file: File) => void;
  sampleId: string | null;
  onSampleIdChange: (id: string | null) => void;
  dark?: boolean;
};

/**
 * Era Bot: Interactive AI assistant that pops up whenever the user starts typing a prompt
 * (on Home/#create, /create, and /chat — never on /creators which uses Era DNA).
 * Asks targeted questions (B-roll vs Pure Motion Graphics, Motion Graphic type, Website Sample,
 * Captions, Transitions, SFX) so Era never guesses wrong or inserts unsolicited stock B-roll.
 */
export function EraBot({
  prompt,
  brollMode,
  onBrollModeChange,
  motionStyle,
  onMotionStyleChange,
  captionTemplate,
  onCaptionTemplateChange,
  transitions,
  onTransitionsChange,
  sfxPack,
  onSfxPackChange,
  customSfxName,
  onUploadCustomSfx,
  sampleId,
  onSampleIdChange,
  dark = false,
}: EraBotProps) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showAllSamples, setShowAllSamples] = useState(false);
  const sfxInputRef = useRef<HTMLInputElement>(null);
  const autoTriggeredRef = useRef(false);

  const asksForMotionGraphics = /motion\s*graphics?|simple\s*motion|kinetic|animated\s*cards?|no\s*b-?roll/i.test(prompt);
  const asksForAiVisualsOrBroll =
    /\b(ai\s*(?:video|footage|image|scene|visual|clip)|generate\s*(?:a\s*)?(?:full\s*)?(?:ai\s*)?(?:video|footage|scene|b-?roll)|add\s*(?:b-?roll|footage|clips|visuals)|stock\s*footage)\b/i.test(prompt) &&
    !/\bno\s*(?:stock\s*)?b-?roll\b/i.test(prompt);

  // Automatically pop up Era Bot as soon as the user types a prompt (and lock B-roll OFF if they mention motion graphics)
  useEffect(() => {
    const trimmed = prompt.trim();
    if (trimmed.length >= 2 && !autoTriggeredRef.current && !dismissed) {
      autoTriggeredRef.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- auto-open popup when user starts typing
      setOpen(true);
    }
    if (trimmed.length === 0) {
      autoTriggeredRef.current = false;
    }
  }, [prompt, dismissed]);

  useEffect(() => {
    if (asksForAiVisualsOrBroll && brollMode === "no") {
      onBrollModeChange("yes");
    } else if (asksForMotionGraphics && !asksForAiVisualsOrBroll && brollMode === "yes") {
      onBrollModeChange("no");
    }
  }, [asksForMotionGraphics, asksForAiVisualsOrBroll, brollMode, onBrollModeChange]);

  const toggleTransition = (id: string) => {
    if (transitions.includes(id)) {
      onTransitionsChange(transitions.filter((t) => t !== id));
    } else {
      onTransitionsChange([...transitions, id]);
    }
  };

  const selectedSample = samples.find((s) => s.id === sampleId) ?? null;
  const visibleSamples = showAllSamples ? samples : samples.slice(0, 8);

  return (
    <div
      className={cn(
        "mt-3 rounded-2xl border transition-all duration-200",
        dark
          ? "border-[#ff5a1f]/35 bg-[#121216]/95 text-[#f4f1ea] shadow-[0_16px_48px_rgba(0,0,0,0.55)]"
          : "border-[var(--accent)]/35 bg-[var(--bg-elevated)] text-[var(--fg)] shadow-lg",
      )}
    >
      {/* Era Bot Header Bar */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => {
            setDismissed(false);
            setOpen((v) => !v);
          }}
          className="flex flex-1 items-center gap-3 text-left"
        >
          <div className="relative size-9 shrink-0 overflow-hidden rounded-xl border border-[#ff5a1f]/50 bg-[#0b0b0c] shadow-[0_0_16px_rgba(255,90,31,0.35)]">
            <Image src="/era-bot.png" alt="Era Bot" width={36} height={36} className="size-full object-cover" />
            <span className="absolute bottom-0.5 right-0.5 size-2 rounded-full bg-[#22c55e] ring-2 ring-black" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#ff5a1f]">ERA BOT · SMART DIRECTOR</span>
              <span className={cn("rounded-full px-2 py-0.5 font-mono text-[10px]", brollMode === "no" ? "bg-[#ff5a1f]/15 text-[#ff5a1f]" : "bg-white/10 text-current/80")}>
                {brollMode === "no" ? "No Stock B-Roll (Pure Motion)" : brollMode === "yes" ? "Stock B-Roll ON" : "Uploaded Media Only"}
              </span>
              {selectedSample && (
                <span className="rounded-full bg-[#ff5a1f]/15 px-2 py-0.5 font-mono text-[10px] text-[#ff5a1f]">
                  Sample: {selectedSample.title}
                </span>
              )}
            </div>
            <p className="truncate text-xs opacity-75">
              {asksForMotionGraphics
                ? "Motion graphics detected — stock B-roll is disabled so you get pure animated vector graphics. Customize below:"
                : "Tell me your exact edit preferences: B-roll, motion graphic style, website sample, captions, transitions & SFX."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-xs font-medium">
            {open ? (
              <>
                Hide <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                Configure <ChevronDown className="size-3.5" />
              </>
            )}
          </span>
        </button>
        {open && (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setDismissed(true);
            }}
            aria-label="Minimize Era Bot"
            className="rounded-full p-1 opacity-60 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Expandable Interactive Q&A Panel */}
      {open && (
        <div className={cn("space-y-4 border-t px-4 py-4 text-xs", dark ? "border-white/10" : "border-[var(--border)]")}>
          {/* Q1: B-Roll vs Motion Graphics */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 font-medium">
              <Sparkles className="size-3.5 text-[#ff5a1f]" />
              1. Do you want stock B-Roll footage or pure Motion Graphics?
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "no" as const, label: "No B-Roll (Pure Motion Graphics)" },
                { id: "yes" as const, label: "Yes, add Stock B-Roll Cutaways" },
                { id: "uploads_only" as const, label: "Only use my uploaded clips & photos" },
              ].map((opt) => {
                const active = brollMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onBrollModeChange(opt.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors",
                      active
                        ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                        : dark
                          ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                    )}
                  >
                    {active && <Check className="size-3" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q2: Motion Graphic Type */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 font-medium">
              <Wand2 className="size-3.5 text-[#ff5a1f]" />
              2. What type of Motion Graphics do you want?
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {MOTION_GRAPHIC_OPTIONS.map((opt) => {
                const active = motionStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMotionStyleChange(opt.id)}
                    className={cn(
                      "flex flex-col items-start rounded-lg border p-2 text-left transition-colors",
                      active
                        ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-current"
                        : dark
                          ? "border-white/10 bg-white/[0.03] text-white/75 hover:border-white/25"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                    )}
                  >
                    <span className="flex w-full items-center justify-between font-semibold text-current">
                      {opt.label}
                      {active && <Check className="size-3 text-[#ff5a1f]" />}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[10px] opacity-70">{opt.detail}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q3: Website Sample Style Picker */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-medium">
                3. Choose a style from Era’s Website Samples <span className="opacity-60">(no extra style fee)</span>:
              </p>
              <button
                type="button"
                onClick={() => setShowAllSamples((v) => !v)}
                className="font-mono text-[11px] text-[#ff5a1f] underline underline-offset-2"
              >
                {showAllSamples ? "Show top 8" : `Browse all ${samples.length} samples`}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {visibleSamples.map((s) => {
                const active = sampleId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSampleIdChange(active ? null : s.id)}
                    className={cn(
                      "group relative flex items-center gap-2 rounded-lg border p-1.5 text-left transition-all",
                      active
                        ? "border-[#ff5a1f] bg-[#ff5a1f]/15 ring-1 ring-[#ff5a1f]"
                        : dark
                          ? "border-white/10 bg-white/[0.03] hover:border-white/25"
                          : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--fg-muted)]",
                    )}
                  >
                    <img
                      src={`/samples/${s.id}.jpg`}
                      alt={s.title}
                      loading="lazy"
                      className="size-9 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold">{s.title}</p>
                      <p className="truncate font-mono text-[9px] uppercase opacity-60">
                        {s.type === "type1" ? "Pop-ups" : s.type === "type2" ? "Full motion" : "Hybrid"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q4: Captions & Q5: Transitions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 font-medium">4. Captions style:</p>
              <div className="flex flex-wrap gap-1.5">
                {CAPTION_TEMPLATE_OPTIONS.map((c) => {
                  const active = captionTemplate === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCaptionTemplateChange(c.id)}
                      title={c.hint}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                          : dark
                            ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                      )}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 font-medium">5. Transitions (Film Burn, Glitch, etc.):</p>
              <div className="flex flex-wrap gap-1.5">
                {TRANSITION_OPTIONS.map((t) => {
                  const active = transitions.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTransition(t.id)}
                      title={t.hint}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                          : dark
                            ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                      )}
                    >
                      {active ? `✓ ${t.label}` : t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Q5b: Cinema Camera Rigs & Optical VFX */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-1.5 font-medium">
                <Sparkles className="size-3.5 text-[#ff5a1f]" />
                6. Cinema Camera Rigs ($0):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CINEMA_CAMERA_OPTIONS.map((cam) => {
                  const active = transitions.includes(cam.id);
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => toggleTransition(cam.id)}
                      title={cam.hint}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                          : dark
                            ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                      )}
                    >
                      {active ? `✓ ${cam.label}` : cam.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 font-medium">
                <Wand2 className="size-3.5 text-[#ff5a1f]" />
                7. Optical VFX & Film Grade ($0):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {OPTICAL_VFX_OPTIONS.map((vfx) => {
                  const active = transitions.includes(vfx.id);
                  return (
                    <button
                      key={vfx.id}
                      type="button"
                      onClick={() => toggleTransition(vfx.id)}
                      title={vfx.hint}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                          : dark
                            ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                      )}
                    >
                      {active ? `✓ ${vfx.label}` : vfx.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Q8: Dedicated SFX Slot */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-medium">
                <Volume2 className="size-3.5 text-[#ff5a1f]" />
                8. Sound Effects & Studio Audio (SFX Slot):
              </p>
              {onUploadCustomSfx && (
                <>
                  <input
                    ref={sfxInputRef}
                    type="file"
                    accept={SFX_ACCEPT}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        onUploadCustomSfx(f);
                        onSfxPackChange("custom");
                      }
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => sfxInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full border border-[#ff5a1f]/40 bg-[#ff5a1f]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#ff5a1f] hover:bg-[#ff5a1f]/20"
                  >
                    {customSfxName ? `Custom SFX: ${customSfxName}` : "+ Upload custom SFX (.mp3/.wav)"}
                  </button>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SFX_PACK_OPTIONS.map((s) => {
                const active = sfxPack === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSfxPackChange(s.id)}
                    title={s.hint}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-[#ff5a1f] bg-[#ff5a1f] text-white"
                        : dark
                          ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/30"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Builds structured director instructions from Era Bot's selected options to append to the prompt. */
export function formatEraBotDirectives(opts: {
  brollMode: BrollChoice;
  motionStyle: string;
  captionTemplate: string;
  transitions: string[];
  sfxPack: string;
  customSfxName?: string | null;
  sampleId?: string | null;
  referenceSummary?: string | null;
  photos?: { name: string; role: "use" | "reference" }[];
  extraFootage?: { name: string }[];
  clipping?: { enabled: boolean; clipCount: number; clipDurationSec: number } | null;
}): string {
  const lines: string[] = [];
  if (opts.brollMode === "no") {
    lines.push("B-roll: no by default (prefer code-driven Studio vector motion graphics; if the user message explicitly asks for AI footage, AI video, or B-roll scenes, include AI/stock media queries and generate the full plan)");
  } else if (opts.brollMode === "yes") {
    lines.push("B-roll: yes (include relevant AI-generated visuals & stock B-roll cutaways)");
  } else {
    lines.push("B-roll: uploads_only (only use customer-uploaded clips/photos; do NOT use stock B-roll)");
  }

  const mg = MOTION_GRAPHIC_OPTIONS.find((m) => m.id === opts.motionStyle);
  if (mg) lines.push(`Motion graphic style: ${mg.label} — ${mg.detail}`);

  if (opts.sampleId) {
    const s = samples.find((item) => item.id === opts.sampleId);
    if (s) lines.push(`Website sample style: ${s.title} (${s.id}) — ${s.detail}`);
  }

  if (opts.captionTemplate) {
    lines.push(`Captions template: ${opts.captionTemplate}`);
  }

  const pureTransitions = opts.transitions.filter((t) => !t.startsWith("camera:") && !t.startsWith("vfx:"));
  const cameraMoves = opts.transitions.filter((t) => t.startsWith("camera:")).map((t) => `[${t}]`);
  const vfxLooks = opts.transitions.filter((t) => t.startsWith("vfx:")).map((t) => `[${t}]`);

  if (pureTransitions.length > 0) {
    lines.push(`Transitions to use at section cuts: ${pureTransitions.map((t) => `[transition:${t}]`).join(", ")}`);
  }
  if (cameraMoves.length > 0) {
    lines.push(`Cinema Camera Rigs to apply to scenes: ${cameraMoves.join(", ")}`);
  }
  if (vfxLooks.length > 0) {
    lines.push(`Optical VFX looks to apply to scenes: ${vfxLooks.join(", ")}`);
  }

  if (opts.sfxPack) {
    lines.push(`SFX slot: ${opts.sfxPack}${opts.customSfxName ? ` (custom audio: ${opts.customSfxName})` : ""}`);
  }

  if (opts.photos?.length) {
    lines.push(
      `Attached prompt photos: ${opts.photos
        .map((p) => `"${p.name}" (${p.role === "reference" ? "use as visual style reference" : "insert/use inside the edit"})`)
        .join(", ")}`,
    );
  }

  if (opts.extraFootage?.length) {
    lines.push(`Additional prompt footage clips attached: ${opts.extraFootage.map((f) => `"${f.name}"`).join(", ")}`);
  }

  if (opts.referenceSummary) {
    lines.push(`Reference Video Edit Structure:\n${opts.referenceSummary}`);
  }

  if (opts.clipping?.enabled) {
    lines.push(
      `Creator AI Clipping Mode: Extract the ${opts.clipping.clipCount} most engaging, high-retention viral moments (~${opts.clipping.clipDurationSec}s each) from this long video, starting each clip on a strong hook.`,
    );
  }

  return lines.join("\n");
}
