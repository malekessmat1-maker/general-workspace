"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Pencil, RotateCcw } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/Button";
import { captionAnimations, captionPositions, captionSizes, captionStyles, formatCaptionSpeed, wordsPerLine } from "@/content/captions";
import { palettes } from "@/content/palettes";
import { getLook } from "@/content/looks";
import { getMotionCategory, getMotionStyle } from "@/content/motionLibrary";
import { type Brief, motionSelection, videoCredits } from "@/lib/brief";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits } from "@/lib/claude/credits";
import { saveBrief } from "@/hooks/useStoredBrief";
import { useDnaLibrary } from "@/components/creators/useDnaLibrary";
import { briefToDna } from "@/lib/brief-dna";

/** The DNA this browser's Style Test result was saved as, so saving again updates the same profile. */
const STYLE_TEST_DNA_KEY = "era.styletest.dna";

const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)?.name ?? id;

export function Review({ brief, set, onEdit, onReset }: { brief: Brief; set: (b: Brief) => void; onEdit: (step: number) => void; onReset: () => void }) {
  const notesId = useId();
  const [saved, setSaved] = useState(false);
  const motionGroups = motionSelection(brief);
  const perVideo = videoCredits(brief);
  const motionStyle = getMotionStyle(brief.motion.styleId);
  const dnaLib = useDnaLibrary();
  const [dnaState, setDnaState] = useState<{ status: "idle" | "saving" | "done" | "error"; message?: string; where?: "account" | "device" }>({ status: "idle" });

  /** The Style Test result becomes the account's DNA and the style Era uses for every edit. */
  async function applyToEveryEdit() {
    setDnaState({ status: "saving" });
    try {
      let id: string | undefined;
      try {
        id = localStorage.getItem(STYLE_TEST_DNA_KEY) ?? undefined;
      } catch {}
      const existing = id ? dnaLib.entries.find((e) => e.dna.id === id)?.dna : undefined;
      const dna = briefToDna(brief, { id: existing ? id : undefined, name: existing?.name ?? "My Style Test" });
      const saved = await dnaLib.save(dna); // also makes it the active DNA (on the account when signed in)
      try {
        localStorage.setItem(STYLE_TEST_DNA_KEY, dna.id);
      } catch {}
      setDnaState({ status: "done", where: saved.where });
    } catch (err) {
      setDnaState({ status: "error", message: (err as Error).message || "Your style couldn’t be saved." });
    }
  }

  // Reaching the review saves the brief so the uploader can attach it.
  useEffect(() => {
    saveBrief(brief);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(true);
  }, [brief]);

  const c = brief.captions;
  const rows: { label: string; value: React.ReactNode; step: number }[] = [
    { label: "Caption look", value: nameOf(captionStyles, c.style), step: 0 },
    { label: "Animation", value: nameOf(captionAnimations, c.animation), step: 1 },
    {
      label: "Colour, size & speed",
      value: (
        <span className="inline-flex flex-wrap items-center gap-2">
          <Dot hex={c.textColor} /> text <Dot hex={c.highlightColor} /> highlight · {nameOf(captionSizes, c.size)} · {nameOf(captionPositions, c.position)} ·{" "}
          {nameOf(wordsPerLine, c.wordsPerLine)} · {formatCaptionSpeed(c.speed)} speed
        </span>
      ),
      step: 2,
    },
    {
      label: "Motion",
      value: (
        <>
          {motionGroups.map((g) => (
            <span key={g.type.id} className="block">
              {g.type.code} — {g.type.name}
              <span className="block text-sm text-muted">{g.elements.map((e) => e.name).join(", ")}</span>
            </span>
          ))}
          <span className="block text-sm text-muted">Style: {motionStyle ? `${motionStyle.name} (${getMotionCategory(motionStyle.category).name})` : "Era’s choice"}</span>
        </>
      ),
      step: 3,
    },
    { label: "Look", value: getLook(brief.lookId)?.name ?? "Era’s choice", step: 4 },
    {
      label: "Logo & fonts",
      value: brief.brand?.logoKey || brief.brand?.fontFamily || brief.brand?.bodyFont
        ? [brief.brand?.logoKey ? "Your logo" : null, brief.brand?.fontFamily ? `${brief.brand.fontFamily} headings` : null, brief.brand?.bodyFont ? `${brief.brand.bodyFont} body` : null].filter(Boolean).join(" · ")
        : "Era’s choice",
      step: 6,
    },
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
        <h2 className="t-h3" tabIndex={-1} data-step-heading>
          Your style brief
        </h2>
        <p className="mt-2 max-w-xl text-ink-2">
          {saved ? "Saved on this device. " : ""}It will be attached automatically when you upload footage. You can change anything before you submit.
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

      <section aria-labelledby="estimate-title" className="frame mt-8 bg-surface p-5 sm:p-6">
        <h3 id="estimate-title" className="t-label text-muted">
          Credit estimate
        </h3>
        <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em]">
          {perVideo} {perVideo === 1 ? "credit" : "credits"} <span className="text-lg font-medium text-muted">per video</span>
        </p>
        <p className="mt-4 text-xs text-muted">Hybrid and full motion longer than 30 seconds cost {displayCredits(CREDIT_TENTHS.opusExport)}; everything else {displayCredits(CREDIT_TENTHS.export)}. The first {FREE_REVISIONS_PER_EXPORT} changes to a video are free, then {displayCredits(CREDIT_TENTHS.revision)} each.</p>
      </section>

      <section aria-labelledby="dna-title" className="frame mt-8 border-accent/40 bg-accent/5 p-5 sm:p-6">
        <h3 id="dna-title" className="t-label text-muted">Your DNA</h3>
        <p className="mt-2 max-w-xl text-ink-2">
          Save this as your DNA and Era uses this style for every edit until you change or delete it. With your DNA ready, just upload your footage: no prompt needed.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => void applyToEveryEdit()} disabled={dnaState.status === "saving"}>
            {dnaState.status === "saving" ? "Saving…" : dnaState.status === "done" ? "Saved: update my DNA" : "Use this style for every edit"}
          </Button>
          {dnaState.status === "done" && (
            <span role="status" className="text-sm text-ink-2">
              {dnaState.where === "account" ? "Saved to your account. Era uses it for every edit until you change or delete it." : "Saved on this device. Log in to use it on every edit."}{" "}
              <Link href="/chat" className="underline underline-offset-4">Upload footage</Link>
            </span>
          )}
          {dnaState.status === "error" && <span role="alert" className="text-sm text-red-500">{dnaState.message}</span>}
        </div>
      </section>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <ButtonLink href="/chat" size="lg" arrow>
          Upload footage with this style
        </ButtonLink>
        <ButtonLink href="/pricing" size="lg" variant="outline">
          See pricing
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
