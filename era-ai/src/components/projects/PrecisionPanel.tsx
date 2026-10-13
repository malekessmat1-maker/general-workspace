"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowUp, Check, Crosshair, Loader2, Lock, Maximize2, Minimize2, Play, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { clampScope, pointScope, precisionInstruction, scopeFromMessage, stamp, type Scope } from "@/lib/precision";
import type { PublicJob } from "@/lib/video/status";
import { submitForm } from "@/lib/web3forms";

const EXAMPLE = "Keep everything the same, but replace the animation at 00:34 with a cleaner graph.";
const MIN_W = 340;

type Msg =
  | { id: number; role: "you"; text: string }
  | { id: number; role: "era"; text: string }
  | { id: number; role: "plan"; request: string; scope: Scope; state: "draft" | "sending" | "sent" | "error"; note?: string; /** Idempotency key; renewed when the range changes. */ rid: string };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type NewMsg = DistributiveOmit<Msg, "id">;

export type PrecisionTarget =
  /** A generated version: send as a new version through VIVI. */
  | { kind: "revise"; jobId: string; credits: number; nextVersion: number; disabled?: boolean; onCreated: (job: PublicJob) => void }
  /** A team-made edit: send the locked-range request to the Era team. */
  | { kind: "team"; projectRef: string; email?: string | null };

/**
 * Precision editing: a chat docked to the right of the screen while the timeline is open. The
 * creator says what to change and where; Era pins that to one section of the timeline, locks the
 * rest, shows both on the timeline, and sends the change as a locked-range request. Resizable
 * (drag the left edge) and full-screen.
 */
export function PrecisionPanel({
  total,
  now,
  selection,
  toSource,
  onScope,
  onSeek,
  onPreview,
  target,
  onClose,
}: {
  total: number;
  now: number;
  /** Timeline range of the selected clip, if any. */
  selection: { start: number; end: number } | null;
  /** Map a timeline time to the original file's time (differs once the creator has cut). */
  toSource: (t: number) => number;
  onScope: (scope: Scope | null) => void;
  onSeek: (t: number) => void;
  onPreview: (scope: Scope) => void;
  target: PrecisionTarget | null;
  onClose: () => void;
}) {
  const [width, setWidth] = useState(440);
  const [full, setFull] = useState(false);
  const [draft, setDraft] = useState("");
  const seq = useRef(1);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 0,
      role: "era",
      text: "Tell me what to change and when. I’ll change only that section and lock everything else — cuts, timing, captions, graphics and sound stay exactly as they are.",
    },
  ]);
  /** A request that named no time, waiting to be pinned to the playhead or a clip. */
  const [pending, setPending] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = [...msgs].reverse().find((m): m is Extract<Msg, { role: "plan" }> => m.role === "plan" && m.state !== "sent");
  useEffect(() => {
    onScope(active?.scope ?? null);
  }, [active?.scope, onScope]);
  useEffect(() => () => onScope(null), [onScope]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const push = (m: NewMsg) => setMsgs((list) => [...list, { ...m, id: seq.current++ } as Msg]);
  const patchPlan = (id: number, patch: Partial<Extract<Msg, { role: "plan" }>>) =>
    setMsgs((list) => list.map((m) => (m.id === id && m.role === "plan" ? { ...m, ...patch } : m)));

  function send(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (text.length < 3) return;
    setDraft("");
    push({ role: "you", text });
    const scope = scopeFromMessage(text, total);
    if (scope) {
      setPending(null);
      push({ role: "plan", request: text, scope, state: "draft", rid: crypto.randomUUID() });
      onSeek(scope.start);
    } else {
      push({ role: "era", text: `Which moment should change? Add a time like “at 00:34” or “from 0:30 to 0:40” — or pin it to the playhead (${stamp(now)})${selection ? " or the selected clip" : ""} below.` });
      // Keep the request so a pin can attach to it.
      setPending(text);
    }
  }

  function pin(scope: Scope | null) {
    const request = pending;
    if (!scope || !request) return;
    setPending(null);
    push({ role: "plan", request, scope, state: "draft", rid: crypto.randomUUID() });
    onSeek(scope.start);
  }

  async function submit(plan: Extract<Msg, { role: "plan" }>) {
    if (!target || plan.state === "sending") return;
    const instruction = precisionInstruction({
      request: plan.request,
      scope: plan.scope,
      total,
      source: { start: toSource(plan.scope.start), end: toSource(plan.scope.end) },
    });
    patchPlan(plan.id, { state: "sending", note: undefined });
    if (target.kind === "team") {
      const r = await submitForm("support", {
        topic: "Precision edit",
        project: target.projectRef,
        email: target.email ?? "",
        message: instruction,
      });
      if (!r.ok) return patchPlan(plan.id, { state: "error", note: r.message });
      patchPlan(plan.id, { state: "sent", note: "Sent to the Era team with the locked range. We’ll reply by email." });
      return;
    }
    try {
      const res = await fetch(`/api/video-jobs/${target.jobId}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientRequestId: plan.rid, prompt: instruction }),
      });
      const data = (await res.json()) as { job?: PublicJob; error?: string };
      if (!res.ok || !data.job) return patchPlan(plan.id, { state: "error", note: data.error ?? "Something went wrong." });
      patchPlan(plan.id, { state: "sent", note: `Started v${target.nextVersion}. Only ${stamp(plan.scope.start)}–${stamp(plan.scope.end)} changes.` });
      target.onCreated(data.job);
    } catch {
      patchPlan(plan.id, { state: "error", note: "We couldn’t reach the server. Try again." });
    }
  }

  // Resize from the left edge.
  const startResize = (e: ReactPointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const base = width;
    const move = (ev: PointerEvent) => setWidth(Math.max(MIN_W, Math.min(window.innerWidth * 0.8, base + (startX - ev.clientX))));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <aside
      aria-label="Precision editing"
      className={cn(
        "fixed z-[70] flex flex-col overflow-hidden border-white/10 bg-[#0B0C10]/[0.97] text-white shadow-[0_0_80px_rgba(0,0,0,0.6)] supports-[backdrop-filter]:backdrop-blur-xl",
        full ? "inset-0" : "inset-x-0 bottom-0 h-[72dvh] rounded-t-[22px] border-t md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[var(--pw)] md:rounded-none md:border-l md:border-t-0",
      )}
      style={{ ["--pw" as string]: `${width}px` }}
    >
      {!full && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          onPointerDown={startResize}
          className="absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-ew-resize touch-none bg-transparent transition-colors hover:bg-[#3B6CFF]/60 md:block"
        />
      )}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-[#3B6CFF]/20 text-[#9DB8FF]"><Crosshair className="size-4" aria-hidden /></span>
          <div>
            <h2 className="text-sm font-semibold">Precision editing</h2>
            <p className="text-[11px] text-white/50">Change one moment. Lock everything else.</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setFull((v) => !v)} aria-label={full ? "Exit full screen" : "Full screen"} title={full ? "Exit full screen" : "Full screen"} className="flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
            {full ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
          </button>
          <button type="button" onClick={onClose} aria-label="Close precision editing" className="flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </header>

      <div ref={listRef} className={cn("flex-1 space-y-3 overflow-y-auto px-4 py-4", full && "mx-auto w-full max-w-3xl")} aria-live="polite">
        {msgs.map((m) =>
          m.role === "you" ? (
            <p key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-white px-3.5 py-2.5 text-sm text-black">{m.text}</p>
          ) : m.role === "era" ? (
            <div key={m.id} className="max-w-[92%] text-sm text-white/80">
              <p className="rounded-2xl rounded-bl-md bg-white/[0.06] px-3.5 py-2.5">{m.text}</p>
              {m.id === 0 && (
                <button type="button" onClick={() => { setDraft(EXAMPLE); inputRef.current?.focus(); }} className="mt-2 rounded-full border border-white/15 px-3 py-1.5 text-left text-xs text-white/70 hover:border-[#9DB8FF] hover:text-white">
                  Try: “{EXAMPLE}”
                </button>
              )}
              {m.id !== 0 && pending && m.id === msgs[msgs.length - 1].id && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => pin(pointScope(now, total, "playhead"))} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:border-[#9DB8FF]">Pin to playhead · {stamp(now)}</button>
                  {selection && (
                    <button type="button" onClick={() => pin(clampScope({ ...selection, from: "selection" }, total))} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:border-[#9DB8FF]">
                      Selected clip · {stamp(selection.start)}–{stamp(selection.end)}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <PlanCard
              key={m.id}
              plan={m}
              total={total}
              target={target}
              onNudge={(scope) => {
                patchPlan(m.id, { scope, rid: crypto.randomUUID() });
                onSeek(scope.start);
              }}
              onPreview={() => onPreview(m.scope)}
              onSend={() => void submit(m)}
            />
          ),
        )}
      </div>

      <form onSubmit={send} className={cn("border-t border-white/10 p-3", full && "mx-auto w-full max-w-3xl")}>
        <div className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/[0.04] p-2 focus-within:border-[#9DB8FF]">
          <label htmlFor="precision-input" className="sr-only">Describe the change</label>
          <textarea
            id="precision-input"
            ref={inputRef}
            rows={2}
            maxLength={1200}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="e.g. At 00:34, swap the chart for a cleaner bar graph"
            className="max-h-40 min-h-[2.75rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-white outline-none placeholder:text-white/35"
          />
          <button type="submit" disabled={draft.trim().length < 3} aria-label="Send" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3B6CFF] text-white disabled:opacity-30">
            <ArrowUp className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-2 px-1 text-[11px] text-white/40">Playhead {stamp(now)} · Enter to send · Shift+Enter for a new line</p>
      </form>
    </aside>
  );
}

function PlanCard({
  plan,
  total,
  target,
  onNudge,
  onPreview,
  onSend,
}: {
  plan: Extract<Msg, { role: "plan" }>;
  total: number;
  target: PrecisionTarget | null;
  onNudge: (scope: Scope) => void;
  onPreview: () => void;
  onSend: () => void;
}) {
  const { scope } = plan;
  const left = (scope.start / total) * 100;
  const width = ((scope.end - scope.start) / total) * 100;
  const nudge = (edge: "start" | "end", d: number) => {
    const next = clampScope({ ...scope, [edge]: scope[edge] + d }, total);
    if (next) onNudge(next);
  };
  const busy = plan.state === "sending";
  const sent = plan.state === "sent";
  const disabled = !target || busy || sent || (target.kind === "revise" && target.disabled);

  return (
    <div className="max-w-full rounded-2xl border border-[#3B6CFF]/40 bg-[#3B6CFF]/[0.08] p-3.5 text-sm">
      <p className="text-white/85">
        I’ll change only <strong className="font-semibold text-white">{stamp(scope.start)}–{stamp(scope.end)}</strong> and lock everything else.
      </p>
      {/* The whole video, with the one section that changes. */}
      <div className="relative mt-3 h-7 overflow-hidden rounded-md bg-white/[0.06]" aria-hidden>
        <div className="absolute inset-y-0 left-0 flex items-center pl-1.5 text-white/35" style={{ width: `${left}%` }}>{left > 12 && <Lock className="size-3" />}</div>
        <div className="absolute inset-y-0 rounded-[4px] bg-[#3B6CFF] shadow-[0_0_16px_rgba(59,108,255,0.6)]" style={{ left: `${left}%`, width: `${Math.max(width, 1.2)}%` }} />
        <div className="absolute inset-y-0 right-0 flex items-center justify-end pr-1.5 text-white/35" style={{ width: `${100 - left - width}%` }}>{100 - left - width > 12 && <Lock className="size-3" />}</div>
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-white/40"><span>00:00</span><span>{stamp(total)}</span></div>

      {!sent && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-white/50">Start</span>
          <Nudge label="Start 0.5 s earlier" onClick={() => nudge("start", -0.5)}>−</Nudge>
          <Nudge label="Start 0.5 s later" onClick={() => nudge("start", 0.5)}>+</Nudge>
          <span className="ml-2 text-white/50">End</span>
          <Nudge label="End 0.5 s earlier" onClick={() => nudge("end", -0.5)}>−</Nudge>
          <Nudge label="End 0.5 s later" onClick={() => nudge("end", 0.5)}>+</Nudge>
          <button type="button" onClick={onPreview} className="ml-auto inline-flex h-7 items-center gap-1 rounded-full border border-white/15 px-2.5 text-white/80 hover:border-white/40">
            <Play className="size-3" aria-hidden /> Watch section
          </button>
        </div>
      )}

      <p className="mt-3 text-xs text-white/55">“{plan.request}”</p>

      {sent ? (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-[#9DB8FF]"><Check className="size-3.5" aria-hidden /> {plan.note}</p>
      ) : (
        <>
          <button
            type="button"
            onClick={onSend}
            disabled={disabled}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40"
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {!target
              ? "Precision edits aren’t available for this video"
              : target.kind === "revise"
                ? `Make v${target.nextVersion} · ${target.credits} credits`
                : "Send to the Era team"}
          </button>
          {target?.kind === "revise" && target.disabled && <p className="mt-2 text-xs text-white/50">Wait for the current version to finish first.</p>}
          {plan.state === "error" && <p role="alert" className="mt-2 text-xs text-danger">{plan.note}</p>}
        </>
      )}
    </div>
  );
}

function Nudge({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex size-7 items-center justify-center rounded-full border border-white/15 font-mono text-white/80 hover:border-white/40">
      {children}
    </button>
  );
}
