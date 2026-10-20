"use client";

import { useState } from "react";
import { Check, MessageCircleQuestion, Sparkles, X } from "lucide-react";

export type EditPreferences = {
  broll: "no" | "yes";
  graphics: "none" | "simple" | "detailed";
  captions: "no" | "yes";
  sfx: "no" | "own";
  transition: "cuts" | "smooth" | "glitch" | "film-burn";
};
export const DEFAULT_EDIT_PREFERENCES: EditPreferences = {
  broll: "no", graphics: "simple", captions: "no", sfx: "no", transition: "smooth",
};

const QUESTIONS: readonly { key: keyof EditPreferences; title: string; options: readonly { value: string; label: string }[] }[] = [
  { key: "graphics", title: "What kind of motion graphics?", options: [{ value: "none", label: "None" }, { value: "simple", label: "Simple and clean" }, { value: "detailed", label: "Detailed animations" }] },
  { key: "broll", title: "Should I add B-roll?", options: [{ value: "no", label: "No B-roll" }, { value: "yes", label: "Yes, add B-roll" }] },
  { key: "captions", title: "Do you want captions?", options: [{ value: "no", label: "No captions" }, { value: "yes", label: "Add captions" }] },
  { key: "transition", title: "Which transitions?", options: [{ value: "cuts", label: "Clean cuts" }, { value: "smooth", label: "Smooth" }, { value: "glitch", label: "Glitch" }, { value: "film-burn", label: "Film burn" }] },
  { key: "sfx", title: "Sound effects?", options: [{ value: "no", label: "No sound effects" }, { value: "own", label: "Use my uploaded SFX pack" }] },
];

export function preferencesPrompt(settings: EditPreferences): string {
  return [
    "Confirmed editing settings (these override defaults):",
    `B-roll: ${settings.broll === "yes" ? "Yes" : "No"}.`,
    `Motion graphics: ${settings.graphics === "none" ? "None" : settings.graphics === "simple" ? "Simple" : "Detailed"}.`,
    `Captions: ${settings.captions === "yes" ? "Yes" : "No"}.`,
    `Transitions: ${settings.transition}.`,
    `Sound effects: ${settings.sfx === "own" ? "Use only attached user SFX assets, if available; never generate substitutes" : "No"}.`,
    "Do not invent assets or override these preferences.",
  ].join("\n");
}

export function EraGuide({ preferences, onChange, open, onClose }: {
  preferences: EditPreferences;
  onChange: (next: EditPreferences) => void;
  open: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const question = QUESTIONS[step];
  if (!open) return null;
  return (
    <div className="mb-3 overflow-hidden rounded-2xl border border-accent/30 bg-raised shadow-lg" role="dialog" aria-label="Era editing assistant">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent-ink"><MessageCircleQuestion className="size-5" aria-hidden /></span>
        <div className="flex-1">
          <p className="text-sm font-semibold">Era Bot <Sparkles className="inline size-3.5 text-accent-ink" aria-hidden /></p>
          <p className="text-xs text-muted">Let’s get the edit right first · {step + 1} of {QUESTIONS.length}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close Era Bot" className="rounded-lg p-2 hover:bg-surface"><X className="size-4" /></button>
      </div>
      <div className="p-4">
        <p className="mb-3 text-sm font-medium">{question.title}</p>
        <div className="flex flex-wrap gap-2">
          {question.options.map((o) => (
            <button key={o.value} type="button" aria-pressed={preferences[question.key] === o.value}
              onClick={() => onChange({ ...preferences, [question.key]: o.value })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs transition-colors ${preferences[question.key] === o.value ? "border-accent bg-accent/10 text-ink" : "border-line text-muted hover:border-line-strong"}`}>
              {preferences[question.key] === o.value && <Check className="size-3" aria-hidden />}{o.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-between">
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="rounded-lg px-3 py-2 text-xs text-muted disabled:opacity-40">Back</button>
          <button type="button" onClick={() => { if (step === QUESTIONS.length - 1) onClose(); else setStep((s) => s + 1); }}
            className="rounded-full bg-accent px-4 py-2 text-xs font-medium text-on-accent">{step === QUESTIONS.length - 1 ? "Done" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
