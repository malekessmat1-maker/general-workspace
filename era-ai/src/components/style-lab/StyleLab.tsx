"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { type Brief, briefSchema, defaultBrief, normaliseBrief, orderTypes, typeMissingElements } from "@/lib/brief";
import { cn } from "@/lib/cn";
import { loadBrief } from "@/hooks/useStoredBrief";
import { getMotionType, motionTypes } from "@/content/motion";
import { getTemplate } from "@/content/templates";
import { LivePreview } from "./LivePreview";
import { CaptionAnimationStep, CaptionStyleStep, ColorSizeStep, LookStep, MotionStep, PaletteStep } from "./Steps";
import { Review } from "./Review";

const steps = [
  { id: "caption-look", label: "Caption look", Component: CaptionStyleStep },
  { id: "animation", label: "Animation", Component: CaptionAnimationStep },
  { id: "color", label: "Colour & size", Component: ColorSizeStep },
  { id: "motion", label: "Motion", Component: MotionStep },
  { id: "look", label: "Look", Component: LookStep },
  { id: "palette", label: "Palette", Component: PaletteStep },
  { id: "review", label: "Your brief", Component: null },
] as const;

const DRAFT_KEY = "era.brief.draft.v1";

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
    // “Use this template” links from the template library: ?template=<id> (older links used ?motion=).
    const params = new URLSearchParams(window.location.search);
    const picked = getTemplate(params.get("template") ?? params.get("motion") ?? undefined);
    if (picked) {
      setBrief((b) => {
        // Add the template's motion types to the selection (keeping any already chosen), each with at least one element.
        const types = orderTypes([...b.motion.types, ...picked.types]);
        const elements = [...b.motion.elements];
        for (const id of picked.types) {
          const type = getMotionType(id);
          if (!type.elements.some((e) => elements.includes(e.id))) elements.push(type.elements[0].id);
        }
        return normaliseBrief({ ...b, motion: { types, elements, styleId: picked.id } });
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
    // A brief must always be valid past the motion step: at least one type, and an element for each.
    if (to > 3 && (brief.motion.types.length === 0 || typeMissingElements(brief))) {
      if (step !== 3) { setDirection(to > step ? 1 : -1); setStep(3); }
      return;
    }
    setDirection(to > step ? 1 : -1);
    setStep(to);
    setVisited((v) => Math.max(v, to));
  };

  const missingType = typeMissingElements(brief);
  const motionBlocked = step === 3 && (brief.motion.types.length === 0 || missingType !== null);
  const motionBlockedReason =
    brief.motion.types.length === 0 ? "Select at least one motion type to continue." : missingType ? `Pick at least one ${motionTypes.find((t) => t.id === missingType)!.name} element to continue.` : null;
  const Component = steps[step].Component;
  const isReview = steps[step].id === "review";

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
                    {String(i + 1).padStart(2, "0")}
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
            Step {step + 1} of {steps.length} · {steps[step].label}
          </p>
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
                <Button size="lg" arrow onClick={() => go(step + 1)} disabled={motionBlocked}>
                  {step === steps.length - 2 ? "See my brief" : `Next: ${steps[step + 1].label}`}
                </Button>
                {motionBlocked && <p className="text-sm text-danger" role="alert">{motionBlockedReason}</p>}
              </div>
            </div>
          )}
        </div>

        {/* Live preview */}
        <aside aria-label="Live preview" className={cn("order-first lg:order-none lg:col-span-4", step < 2 && "hidden lg:block")}>
          <div className="mx-auto max-w-[260px] lg:sticky lg:top-24 lg:max-w-none">
            <LivePreview brief={brief} step={step} />
          </div>
        </aside>
      </div>
    </div>
  );
}
