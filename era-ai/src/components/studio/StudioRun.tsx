"use client";

import { AlertCircle, AudioLines, Check, Circle, Clapperboard, Download, Loader2, Minus, Scissors } from "lucide-react";
import { fetchPremiumAvailability } from "@/components/create/PremiumShotPanel";
import { cn } from "@/lib/cn";
import type { ClipResult, OrchestratorDeps, Progress, StepState, VoiceoverResult } from "@/lib/studio/orchestrate";
import { gatePlan, type GatedPlan, type StudioAbilities, type StudioPlan } from "@/lib/studio/plan";

/** What /api/studio/plan answers. */
type PlanAnswer = { plan: StudioPlan; voiceover: { allowed: boolean; note: string | null } };

/**
 * Asks Era what one prompt needs and what this customer can use: the plan comes from /api/studio/plan, AI clips from
 * the premium availability check. Null when the plan can't be read (the chat then runs a plain edit, as before).
 */
export async function planStudio(prompt: string, opts: { hasFootage: boolean; aspect: string; canEdit: boolean }): Promise<GatedPlan | null> {
  try {
    const [res, premium] = await Promise.all([
      fetch("/api/studio/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, hasFootage: opts.hasFootage, aspect: opts.aspect }) }),
      fetchPremiumAvailability(),
    ]);
    if (!res.ok) return null;
    const answer = (await res.json()) as PlanAnswer;
    if (!answer?.plan) return null;
    const tier = premium?.tiers.find((t) => t.allowed) ?? null;
    const abilities: StudioAbilities = {
      clips: tier ? { tier: tier.id, durations: tier.durations, aspects: tier.aspects } : null,
      clipsNote: premium && !tier ? `${premium.tiers[0]?.upgrade ?? "AI video clips aren’t included with your plan."} Era will skip the AI clips.` : null,
      voiceover: answer.voiceover.allowed,
      voiceoverNote: answer.voiceover.note,
      edit: opts.canEdit,
    };
    return gatePlan(answer.plan, abilities);
  } catch {
    return null;
  }
}

const readError = async (res: Response, fallback: string) => ((await res.json().catch(() => ({}))) as { error?: string }).error ?? fallback;

/** The steps that talk to Era's own endpoints (the edit is the chat's, so it's passed in). */
export function studioDeps(tier: "premium" | "ultra", startEdit: OrchestratorDeps["startEdit"]): OrchestratorDeps {
  return {
    async startClip(clip) {
      const res = await fetch("/api/premium/shots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: clip.prompt, tier, durationS: clip.seconds, aspect: clip.aspect, requestId: crypto.randomUUID() }),
      });
      const data = (await res.json().catch(() => ({}))) as { shot?: { id: string }; error?: string };
      return res.ok && data.shot ? { ok: true, id: data.shot.id } : { ok: false, message: data.error ?? "This clip couldn’t be started." };
    },
    async clipStatus(id) {
      const res = await fetch(`/api/premium/shots/${id}`, { cache: "no-store" });
      if (!res.ok) return { state: "running" };
      const { shot } = (await res.json()) as { shot?: { status: string; resultKey: string | null; fileUrl: string | null; error: string | null } };
      if (shot?.status === "succeeded" && shot.resultKey) return { state: "succeeded", key: shot.resultKey, url: shot.fileUrl };
      if (shot?.status === "failed") return { state: "failed", message: shot.error ?? "This clip couldn’t be made. Your credits were returned." };
      return { state: "running" };
    },
    async makeVoiceover(v) {
      const voice = v.language.toLowerCase().startsWith("ar") ? "layla" : "adam";
      const res = await fetch("/api/generate-voiceover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: v.text, voice, save: true }) });
      if (!res.ok) return { ok: false, message: await readError(res, "The voiceover couldn’t be made.") };
      const data = (await res.json()) as { key?: string; audioUrl?: string };
      if (!data.key) return { ok: false, message: "The voiceover couldn’t be saved." };
      return { ok: true, result: { key: data.key, url: data.audioUrl ?? null, text: v.text, voice } };
    },
    startEdit,
  };
}

export type StudioRunState =
  | { status: "confirm" }
  | { status: "running"; progress: Progress }
  | { status: "done"; progress: Progress; clips: ClipResult[]; voiceover: VoiceoverResult | null; failures: string[] }
  | { status: "cancelled" };

const ICONS = { clips: Clapperboard, voiceover: AudioLines, edit: Scissors } as const;

function StateIcon({ state }: { state: StepState | "waiting" }) {
  if (state === "running") return <Loader2 className="size-4 animate-spin text-accent-ink" aria-hidden />;
  if (state === "done") return <Check className="size-4 text-success" aria-hidden />;
  if (state === "failed") return <AlertCircle className="size-4 text-danger" aria-hidden />;
  if (state === "skipped") return <Minus className="size-4 text-muted" aria-hidden />;
  return <Circle className="size-4 text-muted" aria-hidden />;
}

const STATE_WORD: Record<StepState, string> = { waiting: "Waiting", running: "In progress", done: "Done", failed: "Didn’t work", skipped: "Skipped" };

/**
 * The plan for one prompt, in the chat: what Era will do (and what it costs), then one progress list while it runs.
 * Nothing starts until the customer presses Start, because AI clips spend credits.
 */
export function StudioRun({ gated, state, onStart, onCancel }: { gated: GatedPlan; state: StudioRunState; onStart: () => void; onCancel: () => void }) {
  const progress = state.status === "running" || state.status === "done" ? state.progress : null;
  const clipCredits = gated.steps.find((s) => s.id === "clips")?.credits ?? 0;
  const runningLabel = (id: "clips" | "voiceover" | "edit", label: string) => {
    if (!progress) return label;
    const p = progress[id];
    if (id === "clips" && p.state === "running") return `Making ${progress.clips.total} AI clip${progress.clips.total === 1 ? "" : "s"}… (${progress.clips.done}/${progress.clips.total})`;
    if (id === "voiceover" && p.state === "running") return "Making the voiceover…";
    if (id === "edit" && p.state === "running") return "Editing…";
    return label;
  };
  return (
    <div className="rounded-2xl border border-line bg-raised p-4 text-sm">
      <p className="font-medium">{state.status === "confirm" ? "Here’s what Era will do" : state.status === "cancelled" ? "Cancelled — nothing was made or charged." : "Era is working on it"}</p>
      {state.status !== "cancelled" && (
        <ol className="mt-3 space-y-2" aria-live="polite">
          {gated.steps.map((s) => {
            const Icon = ICONS[s.id];
            const st: StepState = progress ? progress[s.id].state : "waiting";
            const note = progress?.[s.id].message;
            return (
              <li key={s.id} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center">{state.status === "confirm" ? <Icon className="size-4 text-accent-ink" aria-hidden /> : <StateIcon state={st} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block">
                    {runningLabel(s.id, s.label)}
                    {state.status !== "confirm" && <span className="sr-only"> — {STATE_WORD[st]}</span>}
                  </span>
                  {state.status === "confirm" && s.id === "clips" && <span className="block text-xs text-muted">{s.credits?.toLocaleString("en-US")} credits · usually a few minutes</span>}
                  {state.status === "confirm" && s.id === "edit" && <span className="block text-xs text-muted">Uses your footage{gated.plan.aiClips.length ? ", the AI clips" : ""}{gated.plan.voiceover ? " and the voiceover" : ""}. Charged like any edit.</span>}
                  {state.status === "confirm" && s.id === "voiceover" && gated.plan.voiceover && <span className="block truncate text-xs text-muted">“{gated.plan.voiceover.text}”</span>}
                  {note && <span className={cn("block text-xs", st === "failed" ? "text-danger" : "text-muted")}>{note}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {gated.skipped.length > 0 && state.status !== "cancelled" && (
        <ul className="mt-3 space-y-1 rounded-xl bg-surface px-3 py-2 text-xs text-ink-2">
          {gated.skipped.map((s) => (
            <li key={s.id}>{s.reason}</li>
          ))}
        </ul>
      )}
      {state.status === "confirm" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onStart} disabled={!gated.steps.length} className="inline-flex h-10 items-center rounded-full bg-accent px-5 font-medium text-on-accent disabled:opacity-40">
            Start{clipCredits ? ` · ${clipCredits.toLocaleString("en-US")} credits for clips` : ""}
          </button>
          <button type="button" onClick={onCancel} className="inline-flex h-10 items-center rounded-full border border-line-strong px-4">
            Cancel
          </button>
        </div>
      )}
      {state.status === "done" && (
        <div className="mt-4 space-y-3">
          {state.failures.length > 0 && (
            <ul className="space-y-1 text-xs text-muted">
              {state.failures.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          {!gated.plan.edit && state.clips.map((c) => (
            <figure key={c.key} className="space-y-1.5">
              {c.url && <video src={c.url} controls playsInline preload="metadata" className="w-full max-w-xs rounded-xl bg-black" />}
              <figcaption className="flex items-center gap-3 text-xs text-muted">
                <span className="truncate">AI clip {c.index + 1}</span>
                {c.url && (
                  <a href={`${c.url}?download=1`} className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-4">
                    <Download className="size-3.5" aria-hidden /> Download
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
          {!gated.plan.edit && state.voiceover?.url && <audio src={state.voiceover.url} controls preload="none" className="h-10 w-full max-w-sm" />}
        </div>
      )}
    </div>
  );
}
