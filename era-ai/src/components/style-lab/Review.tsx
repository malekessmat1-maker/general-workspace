"use client";

import { useEffect, useId, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/Button";
import { captionAnimations, captionPositions, captionSizes, captionStyles, wordsPerLine } from "@/content/captions";
import { motionTypes } from "@/content/motion";
import { palettes } from "@/content/palettes";
import { getLook } from "@/content/looks";
import { getTemplate, getTemplateCategory } from "@/content/templates";
import { creditPacks } from "@/content/pricing";
import { type Brief, creditsPerMinute } from "@/lib/brief";
import { creditRates } from "@/content/pricing";
import { saveBrief } from "@/hooks/useStoredBrief";

const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)?.name ?? id;

export function Review({ brief, set, onEdit, onReset }: { brief: Brief; set: (b: Brief) => void; onEdit: (step: number) => void; onReset: () => void }) {
  const notesId = useId();
  const [saved, setSaved] = useState(false);
  const types = motionTypes.filter((t) => brief.motion.types.includes(t.id));
  const perMinute = creditsPerMinute(brief);
  const template = getTemplate(brief.motion.styleId);

  // Reaching the review saves the brief so the uploader can attach it.
  useEffect(() => {
    saveBrief(brief);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(true);
  }, [brief]);

  const c = brief.captions;
  const rows: { label: string; value: React.ReactNode; step: number }[] = [
    { label: "Caption look", value: nameOf(captionStyles, c.style), step: 0 },
    {
      label: "Animation",
      value: (
        <>
          {nameOf(captionAnimations, c.animation)}
          <span className="block text-sm font-normal text-muted">{captionAnimations.find((a) => a.id === c.animation)?.timing}</span>
        </>
      ),
      step: 1,
    },
    {
      label: "Colour & size",
      value: (
        <span className="inline-flex flex-wrap items-center gap-2">
          <Dot hex={c.textColor} /> text <Dot hex={c.highlightColor} /> highlight · {nameOf(captionSizes, c.size)} · {nameOf(captionPositions, c.position)} ·{" "}
          {nameOf(wordsPerLine, c.wordsPerLine)}
        </span>
      ),
      step: 2,
    },
    {
      label: "Motion",
      value: (
        <>
          {types.map((t) => `${t.code} ${t.name}`).join(" + ")}
          {types.map((t) => (
            <span key={t.id} className="block text-sm font-normal text-muted">
              {t.name}: {t.elements.filter((e) => brief.motion.elements.includes(e.id)).map((e) => e.name).join(", ")}
            </span>
          ))}
          <span className="block text-sm font-normal text-muted">Template: {template ? `${template.name} (${getTemplateCategory(template.category).name})` : "Era’s choice"}</span>
        </>
      ),
      step: 3,
    },
    { label: "Look", value: getLook(brief.lookId)?.name ?? "Era’s choice", step: 4 },
    {
      label: "Palette",
      value: (
        <span className="inline-flex items-center gap-2">
          {brief.palette.colors.map((hex, i) => (
            <Dot key={i} hex={hex} />
          ))}
          {brief.palette.id === "custom" ? "Custom" : nameOf(palettes, brief.palette.id)}
        </span>
      ),
      step: 5,
    },
  ];

  return (
    <>
      <div className="mb-8">
        <h2 className="t-h2 outline-none" tabIndex={-1} data-step-heading>
          Your style brief
        </h2>
        <p className="mt-2 max-w-xl text-ink-2">
          {saved ? "Saved on this device. " : ""}It is attached automatically when you upload footage on Create, and sent with your project. You can change anything before you submit.
        </p>
      </div>

      <dl className="border-t border-line-strong">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-b border-line py-4 sm:grid-cols-[10rem_1fr_auto]">
            <dt className="t-label pt-1 text-muted">{r.label}</dt>
            <dd className="col-start-1 font-medium sm:col-start-2">{r.value}</dd>
            <dd className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1">
              <button type="button" onClick={() => onEdit(r.step)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:bg-surface hover:text-ink">
                <Pencil className="size-3.5" aria-hidden /> Edit <span className="sr-only">{r.label}</span>
              </button>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-8">
        <label htmlFor={notesId} className="t-label text-muted">
          Notes for your editor <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <textarea
          id={notesId}
          rows={4}
          maxLength={1000}
          value={brief.notes ?? ""}
          onChange={(e) => set({ ...brief, notes: e.target.value || undefined })}
          placeholder="Reference videos, words to emphasise, things to avoid…"
          className="mt-2 w-full rounded-[var(--radius-sm)] border border-line-strong bg-raised p-3 text-[0.9375rem] placeholder:text-muted"
        />
      </div>

      <section aria-labelledby="estimate-title" className="card mt-8 bg-surface p-5 sm:p-6">
        <h3 id="estimate-title" className="t-label text-muted">
          Credit estimate
        </h3>
        <p className="mt-3 text-3xl font-semibold tracking-[-0.03em]">
          ≈ {perMinute} credits <span className="text-lg font-medium text-muted">per finished minute</span>
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          {creditPacks.map((p) => (
            <li key={p.id} className="flex justify-between gap-2 border-b border-line pb-2">
              <span>{p.name}</span>
              <span className="font-mono">≈ {Math.floor(p.credits / perMinute)} min</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">
          Captions {creditRates.captions} + {types.length > 1 ? `the most involved of your ${types.length} motion types` : types[0]?.name.toLowerCase()} per finished minute. Estimates only; the final charge is calculated from your footage length when you submit.
        </p>
      </section>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <ButtonLink href="/create?output=director" size="lg" arrow>
          Upload footage with this style
        </ButtonLink>
        <ButtonLink href="/pricing" size="lg" variant="outline">
          Get credits
        </ButtonLink>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => {
            saveBrief(null);
            onReset();
          }}
        >
          <RotateCcw className="size-4" aria-hidden /> Start over
        </Button>
      </div>
    </>
  );
}

function Dot({ hex }: { hex: string }) {
  return <span className="inline-block size-4 rounded-full border border-line-strong align-middle" style={{ background: hex }} title={hex} />;
}
