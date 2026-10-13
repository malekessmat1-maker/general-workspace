"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { CaptionPreview } from "@/components/previews/CaptionPreview";
import { Button } from "@/components/ui/Button";
import { type Brief, briefSchema, defaultBrief, motionIssue, normaliseBrief } from "@/lib/brief";
import { MotionSequence } from "./MotionSequence";
import { cn } from "@/lib/cn";
import { loadBrief } from "@/hooks/useStoredBrief";
import { getMotionType } from "@/content/motion";
import { getMotionStyle } from "@/content/motionLibrary";
import { CaptionPlayer } from "@/components/previews/CaptionPlayer";
import { MotionStyleScene } from "@/components/motion/MotionStyleScene";
import { CaptionAnimationStep, CaptionStyleStep, ColorSizeStep, LookStep, MotionStep, PaletteStep } from "./Steps";
import { Review } from "./Review";

const steps = [
  { id: "caption-look", label: "Caption look", Component: CaptionStyleStep },
  { id: "animation", label: "Animation", Component: CaptionAnimationStep },
  { id: "color", label: "Colour & size", Component: ColorSizeStep },
  { id: "motion", label: "Motion", Component: MotionStep },
  { id: "look", label: "Look", Component: LookStep },
  { id: "palette", label: "Palette", Component: PaletteStep },
  { id: "review", label: "Review", Component: null },
] as const;

const DRAFT_KEY = "era.brief.draft.v1";
const CHOICES = steps.length - 1; // six choices, then the review

export function StyleLab() {
  const [brief, setBrief] = useState<Brief>(defaultBrief);
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(0);
  const [direction, setDirection] = useState(1);
  // Don't persist until the saved draft has been read, or defaults would overwrite it.
  const [restored, setRestored] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  // Restore a draft (or a finished brief) once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      const draft = raw ? (JSON.parse(raw) as { brief: unknown; step: number; visited: number }) : null;
      const parsed = draft ? briefSchema.safeParse(draft.brief) : null;
      /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from localStorage */
      if (parsed?.success && draft) {
        setBrief(parsed.data);
        setStep(Math.min(Math.max(0, draft.step), steps.length - 1));
        setVisited(Math.min(Math.max(0, draft.visited), steps.length - 1));
      } else {
        const saved = loadBrief();
        if (saved) setBrief(saved);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* ignore corrupt drafts */
    }
    // “Use this style” links from the homepage Motion library: ?motion=<style id>.
    const picked = getMotionStyle(new URLSearchParams(window.location.search).get("motion") ?? undefined);
    if (picked) {
      setBrief((b) => {
        // A library style is full motion: make sure Type 2 is on (alongside anything already chosen).
        const full = getMotionType("type2");
        const types = b.motion.types.includes("type2") ? b.motion.types : [...b.motion.types, "type2" as const];
        const elements = full.elements.some((e) => b.motion.elements.includes(e.id)) ? b.motion.elements : [...b.motion.elements, full.elements[0].id];
        return { ...b, motion: { ...b.motion, types, elements, styleId: picked.id } };
      });
      setStep(3);
      setVisited((v) => Math.max(v, 3));
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ brief, step, visited }));
    } catch {
      /* storage unavailable */
    }
  }, [restored, brief, step, visited]);

  // Move focus to the new step's heading for keyboard and screen-reader users.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const t = window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: true }), 350);
    return () => window.clearTimeout(t);
  }, [step]);

  const go = (to: number) => {
    setDirection(to > step ? 1 : -1);
    setStep(to);
    setVisited((v) => Math.max(v, to));
  };

  const motionProblem = step === 3 ? motionIssue(brief) : null;
  const motionBlocked = motionProblem !== null;
  const Component = steps[step].Component;
  const isReview = steps[step].id === "review";
  const chosenStyle = getMotionStyle(brief.motion.styleId);

  return (
    <div ref={rootRef} className="scroll-mt-20">
      {/* Progress */}
      <nav aria-label="Style test progress" className="border-y border-line">
        <ol className="flex overflow-x-auto [scrollbar-width:none]">
          {steps.map((s, i) => {
            const state = i === step ? "current" : i <= visited ? "done" : "todo";
            return (
              <li key={s.id} className="min-w-[7.5rem] flex-1">
                <button
                  type="button"
                  disabled={state === "todo"}
                  onClick={() => go(i)}
                  aria-current={state === "current" ? "step" : undefined}
                  className={cn(
                    "relative flex w-full flex-col items-start gap-1 px-3 py-4 text-left transition-colors disabled:cursor-not-allowed",
                    state === "current" ? "text-ink" : state === "done" ? "text-ink-2 hover:text-ink" : "text-muted/70",
                  )}
                >
                  <span className={cn("absolute inset-x-0 top-0 h-0.5 transition-colors", state === "current" ? "bg-accent" : state === "done" ? "bg-ink/40" : "bg-transparent")} aria-hidden />
                  <span className="flex items-center gap-1.5 font-mono text-[11px]">
                    {state === "done" && i !== step ? <Check className="size-3 text-accent-ink" strokeWidth={3} aria-hidden /> : null}
                    {i < CHOICES ? String(i + 1).padStart(2, "0") : "✓"}
                  </span>
                  <span className="whitespace-nowrap text-sm font-medium">{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid gap-10 pt-10 lg:grid-cols-12 lg:gap-14">
        <div className="min-w-0 lg:col-span-8">
          <p className="t-label mb-4 text-accent-ink" aria-live="polite">
            {isReview ? "Review" : `Choice ${step + 1} of ${CHOICES} · ${steps[step].label}`}
          </p>
          {restored && step === 0 && visited === 0 && (
            <div className="mb-8 flex flex-col gap-3 rounded-[var(--radius-md)] border border-accent/50 bg-accent/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-ink-2">
                <strong className="font-semibold text-ink">In a hurry?</strong> Use the recommended style — bold captions that pop in, Pop-up motion and the Ember
                palette — and adjust anything later.
              </p>
              <Button
                variant="ink"
                className="shrink-0"
                onClick={() => {
                  setBrief(defaultBrief);
                  go(steps.length - 1);
                  setVisited(steps.length - 1);
                }}
              >
                Use recommended
              </Button>
            </div>
          )}
          {!restored ? (
            <div className="min-h-[36rem] animate-pulse rounded-[var(--radius-md)] bg-surface" aria-hidden />
          ) : (
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <m.div
              key={steps[step].id}
              custom={direction}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -24 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            >
              {isReview || !Component ? (
                <Review brief={brief} set={setBrief} onEdit={go} onReset={() => { setBrief(defaultBrief); go(0); setVisited(0); }} />
              ) : (
                <Component brief={brief} set={(b: Brief) => setBrief(normaliseBrief(b))} />
              )}
            </m.div>
          </AnimatePresence>
          )}

          {restored && !isReview && (
            <div className="mt-12 flex flex-col-reverse items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="ghost" onClick={() => go(step - 1)} disabled={step === 0} className="sm:-ml-5">
                <ArrowLeft className="size-4" aria-hidden /> Back
              </Button>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                  {step < steps.length - 2 && (
                    <Button variant="ghost" onClick={() => go(steps.length - 1)} disabled={motionBlocked}>
                      Skip to review
                    </Button>
                  )}
                  <Button size="lg" arrow onClick={() => go(step + 1)} disabled={motionBlocked}>
                    {step === steps.length - 2 ? "Review my choices" : `Next: ${steps[step + 1].label}`}
                  </Button>
                </div>
                {motionProblem ? <p className="text-sm text-danger">{motionProblem}</p> : step < steps.length - 2 && <p className="text-sm text-ink-2">Skipping keeps the defaults for the remaining choices.</p>}
              </div>
            </div>
          )}
        </div>

        {/* Live preview */}
        <aside aria-label="Live preview" className={cn("order-first lg:order-none lg:col-span-4", step < 2 && "hidden lg:block")}>
          <div className="mx-auto max-w-[240px] lg:sticky lg:top-24 lg:max-w-none">
            <p className="t-label mb-3 hidden text-muted lg:block">Live preview</p>
            {step < 3 ? (
              <CaptionPlayer look={brief.captions} label="Your captions" />
            ) : chosenStyle ? (
              <div className="relative overflow-hidden rounded-[var(--radius-md)]">
                <MotionStyleScene scene={chosenStyle.scene} ratio="9/16" />
                <CaptionPreview look={brief.captions} />
                <span className="absolute left-3 top-3 z-10 rounded-full bg-black/55 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white">{chosenStyle.name}</span>
              </div>
            ) : (
              <MotionSequence brief={brief}>
                <CaptionPreview look={brief.captions} />
              </MotionSequence>
            )}
            <div className="mt-4 hidden h-3 overflow-hidden rounded-full border border-line lg:flex" aria-hidden>
              {brief.palette.colors.map((c, i) => (
                <span key={i} className="flex-1" style={{ background: c }} />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
