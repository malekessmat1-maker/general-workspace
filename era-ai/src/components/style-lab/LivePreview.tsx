"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CaptionPreview } from "@/components/previews/CaptionPreview";
import { Monitor } from "@/components/previews/Monitor";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { captionAnimations, captionStyles } from "@/content/captions";
import { motionTypes } from "@/content/motion";
import { getTemplate } from "@/content/templates";
import { getLook } from "@/content/looks";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import type { Brief } from "@/lib/brief";

const CYCLE_MS = 4200;

/**
 * The Style Test's live preview. Caption steps show the caption on the test
 * shot; from the motion step on, it plays every selected element in turn —
 * across all selected motion types — with your captions and palette on top.
 */
export function LivePreview({ brief, step }: { brief: Brief; step: number }) {
  const reduced = usePrefersReducedMotion();
  const elements = motionTypes.flatMap((t) => t.elements.filter((e) => brief.motion.elements.includes(e.id)).map((e) => ({ ...e, type: t })));
  const [index, setIndex] = useState(0);
  const current = elements.length ? elements[index % elements.length] : null;

  useEffect(() => {
    if (step < 3 || reduced || elements.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => i + 1), CYCLE_MS);
    return () => window.clearInterval(id);
  }, [step, reduced, elements.length]);

  const template = getTemplate(brief.motion.styleId);
  const look = getLook(brief.lookId);
  const c = brief.captions;

  return (
    <div>
      <p className="t-label mb-3 hidden text-muted lg:block">Live preview</p>
      {step < 3 || !current ? (
        <Monitor ratio="9/16" label="Your captions">
          <CaptionPreview look={c} />
        </Monitor>
      ) : (
        <MotionPreview key={current.id} element={current.id} ratio="9/16" colors={brief.palette.colors}>
          <CaptionPreview look={c} />
          <span className="absolute left-3 top-3 z-20 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-white backdrop-blur-sm">
            {current.type.code} · {current.name}
          </span>
        </MotionPreview>
      )}

      {step >= 3 && elements.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setIndex((i) => i - 1 + elements.length)} aria-label="Previous element" className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong hover:border-ink">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <p className="font-mono text-xs text-muted" aria-live="polite">
            {(index % elements.length) + 1} / {elements.length} elements
          </p>
          <button type="button" onClick={() => setIndex((i) => i + 1)} aria-label="Next element" className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong hover:border-ink">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <dl className="mt-5 hidden space-y-2 border-t border-line pt-4 text-sm lg:block">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Captions</dt>
          <dd className="text-right">
            {captionStyles.find((s) => s.id === c.style)?.name} · {captionAnimations.find((a) => a.id === c.animation)?.name}
          </dd>
        </div>
        {step >= 3 && (
          <>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Motion</dt>
              <dd className="text-right">{motionTypes.filter((t) => brief.motion.types.includes(t.id)).map((t) => t.name).join(" + ") || "None yet"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Template</dt>
              <dd className="text-right">{template?.name ?? "Era’s choice"}</dd>
            </div>
          </>
        )}
        {step >= 4 && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Look</dt>
            <dd className="text-right">{look?.name ?? "Era’s choice"}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4 hidden h-2.5 overflow-hidden rounded-full border border-line lg:flex" aria-hidden>
        {brief.palette.colors.map((col, i) => (
          <span key={i} className="flex-1" style={{ background: col }} />
        ))}
      </div>
    </div>
  );
}
