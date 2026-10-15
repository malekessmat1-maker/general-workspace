"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle, ArrowUp, ChevronDown, Download, History, Loader2, Palette, Plus, Sparkles, Wallet, Wand2, X } from "lucide-react";
import { durationsFor, outputCredits } from "@/lib/credits";
import { getSkipCustomise, setSkipCustomise, takePendingChat, type PendingChat } from "@/lib/chat-handoff";
import { cn } from "@/lib/cn";
import type { PublicJob } from "@/lib/video/status";
import { CustomizePanel, CustomizationSummary, emptyCustomization, type Customization } from "./CustomizePanel";

type Settings = { output: "motion" | "graphic"; aspect: PendingChat["aspect"]; durationSeconds: number };
type Turn =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "offer" }
  | { id: string; kind: "customize" }
  | { id: string; kind: "summary"; c: Customization }
  | { id: string; kind: "job"; job: PublicJob }
  | { id: string; kind: "error"; text: string; code?: string };

export type ChatSummary = { ref: string; title: string; createdAt: string };

/**
 * What the chat may spend. "billing": plan credits and export time (quarter-minutes); `minimum`
 * is what a new video sets aside before it is sent. "studio": the older studio credits with a
 * fixed price per video. `available: null` means the balance couldn't be read: never a lock.
 */
export type ChatCredits = {
  engine: "billing" | "studio";
  available: number | null;
  exportAvailable: number | null;
  unlimited: boolean;
  minimum: { motion: number; graphic: number; export: number } | null;
};

type Unit = "generation" | "export";
type Need = { generation: number; export: number };

/** The chat has stopped because the customer can't pay for the next video. */
type OutOfCredits = { unit: Unit; need: Need; have: Need; why: "refused" | "stopped" | "empty"; prompt?: string };

/** The least a new video can need: anything below it means the customer is out of credits. */
function cheapestNew(c: ChatCredits): number {
  if (c.engine === "billing") return c.minimum ? Math.min(c.minimum.motion, c.minimum.graphic) : 1;
  return Math.min(...(["motion", "graphic"] as const).flatMap((o) => durationsFor(o).map((d) => outputCredits(o, d))));
}

/** The least the next request in this chat can need: an edit when it can be changed, otherwise a new video. */
function needFor(c: ChatCredits, s: { canRevise: boolean; revisionCredits: number }): Need {
  if (c.engine === "studio") return { generation: s.canRevise ? s.revisionCredits : cheapestNew(c), export: 0 };
  // An edit sets aside at least the multi-scene minimum.
  return { generation: s.canRevise && c.minimum ? c.minimum.motion : cheapestNew(c), export: c.minimum?.export ?? 0 };
}

const haveOf = (c: ChatCredits): Need => ({ generation: Math.max(0, c.available ?? 0), export: Math.max(0, c.exportAvailable ?? 0) });

/** Which unit the customer is short of for `need`, or null when they can go ahead (or the balance is unknown). */
function shortOf(c: ChatCredits, need: Need): Unit | null {
  if (c.unlimited || c.available === null) return null;
  if (c.available < need.generation) return "generation";
  if (c.exportAvailable !== null && c.exportAvailable < need.export) return "export";
  return null;
}

/** A refusal from the server: `need`/`have` are in `unit` (export: quarter-minutes); studio sends `required`/`balance`. */
type RefusalBody = { code?: string; unit?: string; need?: number; have?: number; required?: number; balance?: number };

const POLL_MS = 5000;
const uid = () => Math.random().toString(36).slice(2);

function turnsFrom(versions: PublicJob[]): Turn[] {
  return versions.flatMap((v) => [
    { id: `u-${v.id}`, kind: "user" as const, text: v.prompt },
    { id: `j-${v.id}`, kind: "job" as const, job: v },
  ]);
}

/**
 * The chat: type a prompt, optionally fine-tune colours and motion, and the
 * finished video appears right here. Follow-up messages make the next version.
 */
export function ChatApp({
  initialRef,
  initialVersions,
  initialTitle,
  history,
  revisable,
  revisionCredits,
  enabled,
  credits,
}: {
  initialRef: string | null;
  initialVersions: PublicJob[];
  initialTitle: string | null;
  history: ChatSummary[];
  revisable: boolean;
  revisionCredits: number;
  enabled: boolean;
  credits: ChatCredits;
}) {
  const [ref, setRef] = useState(initialRef);
  const [title, setTitle] = useState(initialTitle);
  const [chats, setChats] = useState(history);
  const [turns, setTurns] = useState<Turn[]>(() => turnsFrom(initialVersions));
  const [text, setText] = useState("");
  const [settings, setSettings] = useState<Settings>({ output: "motion", aspect: "9:16", durationSeconds: 15 });
  const [pending, setPending] = useState<{ prompt: string; custom: Customization } | null>(null);
  const references = useRef<PendingChat["references"]>([]);
  const [sending, setSending] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [skipNext, setSkipNext] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requestId = useRef<string | null>(null);
  const billing = credits.engine === "billing";
  const api = useMemo(
    () => ({
      create: billing ? "/api/chat/videos" : "/api/video-jobs",
      revise: (id: string) => (billing ? `/api/chat/videos/${id}/edit` : `/api/video-jobs/${id}/revise`),
      poll: (id: string) => (billing ? `/api/chat/videos/${id}` : `/api/video-jobs/${id}`),
    }),
    [billing],
  );
  const [wallet, setWallet] = useState(credits);
  const [outOfCredits, setOutOfCredits] = useState<OutOfCredits | null>(() => {
    if (!enabled) return null;
    const need = needFor(credits, { canRevise: Boolean(initialRef) && revisable && initialVersions.some((v) => v.phase === "ready"), revisionCredits });
    const unit = shortOf(credits, need);
    return unit ? { unit, need, have: haveOf(credits), why: "empty" } : null;
  });

  const jobs = turns.flatMap((t) => (t.kind === "job" ? [t.job] : []));
  const busy = jobs.some((j) => j.active) || sending;
  const latestReady = [...jobs].reverse().find((j) => j.phase === "ready");
  const canRevise = Boolean(ref) && revisable && Boolean(latestReady);
  // The latest chat state for the credit checks below (their listeners outlive renders).
  const live = useRef({ canRevise, anyActive: busy });
  useEffect(() => {
    live.current = { canRevise, anyActive: busy };
  });

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  // Poll videos that are still being made.
  const active = jobs.filter((j) => j.active).map((j) => j.id).join(",");
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const tick = async () => {
      for (const id of active.split(",")) {
        try {
          const res = await fetch(api.poll(id), { cache: "no-store" });
          if (!res.ok) continue;
          const { job } = (await res.json()) as { job: PublicJob };
          if (stopped) return;
          setTurns((list) => list.map((t) => (t.kind === "job" && t.job.id === job.id ? { ...t, job } : t)));
          if (job.stopCode === "out_of_credits") {
            const need = job.need ?? { generation: job.cost?.setAside ?? 0, export: 0 };
            setOutOfCredits((o) => o ?? { unit: "generation", need, have: { generation: 0, export: 0 }, why: "stopped" });
          }
          if (!job.active) window.dispatchEvent(new Event("era:credits"));
        } catch {
          // offline for a moment — next tick
        }
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    void tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- api depends only on the engine, fixed for this chat
  }, [active]);

  // Credits: re-read whenever they may have changed (a video ended, another tab, coming back to the page).
  // Out of credits locks the whole chat; it unlocks only once the server says there's enough again.
  // Listeners are registered once and read the latest state, so no answer is dropped by a re-render.
  const check = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/credits?engine=${credits.engine}`, { cache: "no-store" });
      if (!res.ok) return;
      const c = (await res.json()) as ChatCredits;
      if (c.engine !== credits.engine) return; // another chat's wallet
      setWallet(c);
      const { canRevise: revisableNow, anyActive } = live.current;
      setOutOfCredits((o) => {
        const base = needFor(c, { canRevise: revisableNow, revisionCredits });
        const need = o && o.why !== "empty" ? { generation: Math.max(o.need.generation, base.generation), export: Math.max(o.need.export, base.export) } : base;
        const unit = shortOf(c, need);
        if (!unit) {
          if (c.available === null) return o; // balance unknown: keep things as they are
          if (o?.prompt) setText((t) => t || o.prompt!);
          return null;
        }
        if (o) return { ...o, unit, need, have: haveOf(c) };
        return anyActive ? null : { unit, need, have: haveOf(c), why: "empty" };
      });
    } catch {
      // offline for a moment — next event
    }
  }, [credits.engine, revisionCredits]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void check();
    window.addEventListener("era:credits", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("era:credits", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  // While locked, look again every 30 seconds (credits may be added in another tab or by us).
  const locked = Boolean(outOfCredits);
  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => void check(), 30_000);
    return () => clearInterval(timer);
  }, [locked, check]);

  /** A refusal from the server: the chat stops and says why. */
  const refusedForCredits = useCallback((data: RefusalBody, prompt: string) => {
    if (data.code !== "out_of_credits" && data.code !== "insufficient_credits") return false;
    const unit: Unit = data.unit === "export" ? "export" : "generation";
    const need = data.need ?? data.required ?? 0;
    const have = data.have ?? data.balance ?? 0;
    setOutOfCredits({
      unit,
      need: unit === "export" ? { generation: 0, export: need } : { generation: need, export: 0 },
      have: unit === "export" ? { generation: 0, export: have } : { generation: have, export: 0 },
      why: "refused",
      prompt,
    });
    window.dispatchEvent(new Event("era:credits"));
    return true;
  }, []);

  const create = useCallback(
    async (prompt: string, custom: Customization, s: Settings) => {
      setPending(null);
      setSending(true);
      requestId.current ??= crypto.randomUUID();
      const customised = custom.lookId || custom.colors || custom.motionStyleId;
      setTurns((list) => [...list.filter((t) => t.kind !== "offer" && t.kind !== "customize"), ...(customised ? [{ id: uid(), kind: "summary" as const, c: custom }] : [])]);
      try {
        const res = await fetch(api.create, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientRequestId: requestId.current,
            prompt,
            output: s.output,
            aspect: s.aspect,
            durationSeconds: s.durationSeconds,
            lookId: custom.lookId,
            ...(s.output === "motion" ? { visuals: custom.visuals, narration: custom.narration, music: custom.music } : {}),
            references: references.current ?? [],
            style: custom.colors || custom.motionStyleId ? { ...(custom.colors ? { colors: custom.colors } : {}), ...(custom.motionStyleId ? { motionStyleId: custom.motionStyleId } : {}) } : undefined,
          }),
        });
        const data = (await res.json()) as RefusalBody & { ref?: string; job?: PublicJob; error?: string };
        if (!res.ok || !data.ref || !data.job) {
          requestId.current = null;
          if (data.job) setTurns((list) => [...list, { id: `j-${data.job!.id}`, kind: "job", job: data.job! }]);
          if (!refusedForCredits(data, prompt)) setTurns((list) => [...list, { id: uid(), kind: "error", text: data.error ?? "Something went wrong.", code: data.code }]);
          return;
        }
        requestId.current = null;
        references.current = [];
        setRef(data.ref);
        setTitle(prompt.slice(0, 70));
        setChats((c) => [{ ref: data.ref!, title: prompt.slice(0, 70), createdAt: new Date().toISOString() }, ...c.filter((x) => x.ref !== data.ref)]);
        setTurns((list) => [...list, { id: `j-${data.job!.id}`, kind: "job", job: data.job! }]);
        window.history.replaceState(null, "", `/chat/${data.ref}`);
        window.dispatchEvent(new Event("era:credits"));
      } catch {
        // Same request id on retry: a request that did arrive is returned, not repeated.
        setTurns((list) => [...list, { id: uid(), kind: "error", text: "We couldn't reach the server. Check your connection and try again." }]);
      } finally {
        setSending(false);
      }
    },
    [api.create, refusedForCredits],
  );

  const startNew = useCallback(
    (prompt: string, s: Settings, initial?: Partial<Customization>) => {
      const custom = { ...emptyCustomization(), ...initial };
      setTurns((list) => [...list, { id: uid(), kind: "user", text: prompt }]);
      if (getSkipCustomise()) return void create(prompt, custom, s);
      setPending({ prompt, custom });
      setTurns((list) => [...list, { id: uid(), kind: "offer" }]);
    },
    [create],
  );

  // A prompt handed over from the homepage or the Create page (kept for later while out of credits).
  useEffect(() => {
    if (initialRef || !enabled || outOfCredits) return;
    const p = takePendingChat();
    if (!p) return;
    const allowed = durationsFor(p.output);
    const s: Settings = { output: p.output, aspect: p.aspect, durationSeconds: allowed.includes(p.durationSeconds) ? p.durationSeconds : allowed[0] };
    references.current = p.references ?? [];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time handoff from another page
    setSettings(s);
    startNew(p.prompt, s, { lookId: p.lookId ?? null, visuals: p.visuals ?? "graphics", narration: p.narration, music: p.music });
  }, [initialRef, enabled, startNew, outOfCredits]);

  async function revise(change: string) {
    if (!latestReady) return;
    setSending(true);
    requestId.current ??= crypto.randomUUID();
    setTurns((list) => [...list, { id: uid(), kind: "user", text: change }]);
    try {
      const res = await fetch(api.revise(latestReady.id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientRequestId: requestId.current, prompt: change }),
      });
      const data = (await res.json()) as RefusalBody & { job?: PublicJob; error?: string };
      requestId.current = null;
      if (!res.ok && data.job) setTurns((list) => [...list, { id: `j-${data.job!.id}`, kind: "job", job: data.job! }]);
      if (!res.ok || !data.job) {
        if (refusedForCredits(data, change)) return;
        return setTurns((list) => [...list, { id: uid(), kind: "error", text: data.error ?? "Something went wrong.", code: data.code }]);
      }
      setTurns((list) => [...list, { id: `j-${data.job!.id}`, kind: "job", job: data.job! }]);
      window.dispatchEvent(new Event("era:credits"));
    } catch {
      setTurns((list) => [...list, { id: uid(), kind: "error", text: "We couldn't reach the server. Try again." }]);
    } finally {
      setSending(false);
    }
  }

  function send() {
    const value = text.trim();
    if (value.length < 3 || busy || pending || outOfCredits) return;
    setText("");
    if (!ref) return startNew(value, settings);
    if (canRevise) return void revise(value);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  // Auto-grow the input.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  const inputLocked = !enabled || busy || Boolean(pending) || Boolean(outOfCredits) || (Boolean(ref) && !canRevise);
  const placeholder = !enabled
    ? "Instant generation isn't switched on yet."
    : outOfCredits
      ? "You're out of credits — add credits to keep going."
      : pending
      ? "Choose how to continue above…"
      : busy
        ? "VIVI is making your video…"
        : ref
          ? canRevise
            ? "Ask for changes — e.g. “make it warmer and shorter”"
            : "Start a new chat to make another video"
          : "Describe the video you want…";

  const empty = turns.length === 0;

  return (
    <div className="flex h-[calc(100dvh-69px)] min-h-[32rem]">
      {/* History */}
      <aside className={cn("w-72 shrink-0 flex-col border-r border-line bg-surface/40", drawer ? "fixed inset-y-0 left-0 z-50 flex bg-bg shadow-2xl" : "hidden md:flex")} aria-label="Your chats">
        <div className="flex items-center gap-2 p-3">
          <Link href="/chat" onClick={() => setDrawer(false)} className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-line-strong px-3 text-sm font-medium hover:border-ink">
            <Plus className="size-4" aria-hidden /> New chat
          </Link>
          {drawer && (
            <button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="flex size-10 items-center justify-center rounded-xl hover:bg-surface">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <p className="t-label px-4 pb-1 pt-2 text-muted">Recent</p>
        <ul className="flex-1 overflow-y-auto px-2 pb-4">
          {chats.length === 0 && <li className="px-2 py-2 text-sm text-muted">Your videos will appear here.</li>}
          {chats.map((c) => (
            <li key={c.ref}>
              <Link
                href={`/chat/${c.ref}`}
                onClick={() => setDrawer(false)}
                aria-current={c.ref === ref ? "page" : undefined}
                className={cn("block truncate rounded-lg px-3 py-2 text-sm", c.ref === ref ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-raised")}
              >
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/projects" className="border-t border-line px-4 py-3 text-sm text-muted hover:text-ink">All projects →</Link>
      </aside>
      {drawer && <button type="button" aria-label="Close history" className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setDrawer(false)} />}

      {/* Conversation */}
      <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 md:hidden">
          <button type="button" onClick={() => setDrawer(true)} className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm hover:bg-surface">
            <History className="size-4" aria-hidden /> Chats
          </button>
          <span className="truncate text-sm text-muted">{title ?? "New chat"}</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-8">
            {empty && (
              <div className="pt-[12vh] text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink"><Sparkles className="size-6" aria-hidden /></span>
                <h1 className="t-h2 mt-5">What should we make?</h1>
                <p className="mx-auto mt-3 max-w-md text-muted">Describe a video. You can fine-tune colours and motion if you like — or just send it. Your video appears right here when it’s ready.</p>
                {enabled && (
                  <ul className="mx-auto mt-8 grid max-w-xl gap-2 sm:grid-cols-2">
                    {["A 30-second explainer on compound interest, warm and simple", "Launch teaser for my budgeting app — dark, premium", "The Silk Road in 30 seconds on an animated map", "A punchy ad for a coffee brand with bold type"].map((ex) => (
                      <li key={ex}>
                        <button type="button" onClick={() => { setText(ex); inputRef.current?.focus(); }} className="h-full w-full rounded-xl border border-line px-4 py-3 text-left text-sm text-ink-2 hover:border-line-strong hover:text-ink">{ex}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <ol className="space-y-6">
              {turns.map((t) => (
                <li key={t.id}>
                  {t.kind === "user" && (
                    <div className="flex justify-end">
                      <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink px-4 py-3 text-[0.9375rem] text-bg">{t.text}</p>
                    </div>
                  )}
                  {t.kind === "offer" && pending && (
                    <Assistant>
                      <p>Want to fine-tune colours and motion before I start? It’s optional — I can work from your prompt alone.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={() => setTurns((l) => l.map((x) => (x.id === t.id ? { id: x.id, kind: "customize" } : x)))} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm hover:border-ink">
                          <Palette className="size-4" aria-hidden /> Customise colours & motion
                        </button>
                        <button type="button" disabled={Boolean(outOfCredits)} onClick={() => { if (skipNext) setSkipCustomise(true); void create(pending.prompt, pending.custom, settings); }} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-40">
                          <Sparkles className="size-4" aria-hidden /> No thanks, just make it
                        </button>
                      </div>
                      <label className="mt-3 flex items-center gap-2 text-xs text-muted">
                        <input type="checkbox" checked={skipNext} onChange={(e) => setSkipNext(e.target.checked)} /> Don’t ask me again
                      </label>
                    </Assistant>
                  )}
                  {t.kind === "customize" && pending && !outOfCredits && (
                    <Assistant>
                      <p>Pick anything you care about — leave the rest on “Let VIVI choose”.</p>
                      <CustomizePanel initial={pending.custom} multiScene={settings.output === "motion"} onDone={(c) => void create(pending.prompt, c, settings)} onSkip={() => void create(pending.prompt, emptyCustomization(), settings)} />
                    </Assistant>
                  )}
                  {t.kind === "summary" && <Assistant><CustomizationSummary c={t.c} /></Assistant>}
                  {t.kind === "job" && <JobMessage job={t.job} />}
                  {t.kind === "error" && (
                    <Assistant>
                      <p className="flex items-start gap-2 text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {t.text}</p>
                      {(t.code === "daily_limit" || t.code === "paused") && <p className="mt-1 text-sm text-muted">This isn’t about your credits.</p>}
                    </Assistant>
                  )}
                </li>
              ))}
              {sending && (
                <li>
                  <Assistant><span className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Starting…</span></Assistant>
                </li>
              )}
            </ol>
            <div ref={endRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-line bg-bg/80 px-4 pb-4 pt-3 backdrop-blur">
          <div className="mx-auto w-full max-w-3xl">
            {outOfCredits && enabled && <OutOfCreditsPanel state={outOfCredits} wallet={wallet} onCheck={() => window.dispatchEvent(new Event("era:credits"))} />}
            <div className={cn("rounded-[22px] border bg-raised p-2.5 transition-colors focus-within:border-[var(--focus)]", inputLocked ? "border-line" : "border-line-strong")}>
              <label htmlFor="chat-input" className="sr-only">Message</label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={1}
                value={text}
                maxLength={4000}
                disabled={inputLocked}
                onChange={(e) => { setText(e.target.value); requestId.current = null; }}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                className="block max-h-[200px] w-full resize-none bg-transparent px-2 py-1.5 text-[1rem] leading-relaxed outline-none placeholder:text-muted disabled:cursor-not-allowed"
              />
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {!ref && (
                  <>
                    <Pick label="Type" value={settings.output} onChange={(v) => setSettings((s) => ({ ...s, output: v as Settings["output"], durationSeconds: durationsFor(v as Settings["output"])[0] }))} options={[["motion", "Motion video"], ["graphic", "Single graphic"]]} />
                    <Pick label="Shape" value={settings.aspect} onChange={(v) => setSettings((s) => ({ ...s, aspect: v as Settings["aspect"] }))} options={[["9:16", "9:16 Vertical"], ["16:9", "16:9 Wide"], ["1:1", "1:1 Square"], ["4:5", "4:5 Feed"]]} />
                    <Pick label="Length" value={String(settings.durationSeconds)} onChange={(v) => setSettings((s) => ({ ...s, durationSeconds: Number(v) }))} options={durationsFor(settings.output).map((d) => [String(d), `${d}s`])} />
                  </>
                )}
                {ref && canRevise && (
                  <span className="inline-flex items-center gap-1.5 px-2 text-xs text-muted">
                    <Wand2 className="size-3.5" aria-hidden /> Changes make a new version{billing ? "" : ` · ${revisionCredits} credits`}
                  </span>
                )}
                {ref && !canRevise && !busy && <Link href="/chat" className="px-2 text-xs font-medium underline">New chat</Link>}
                <button type="button" onClick={send} disabled={inputLocked || text.trim().length < 3} aria-label="Send" className="ml-auto flex size-9 items-center justify-center rounded-full bg-accent text-on-accent transition-opacity disabled:opacity-35">
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />}
                </button>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">
              Videos are made with AI and may contain mistakes.{" "}
              {billing
                ? "Each video sets aside its estimate plus a safety margin; you're charged what it really costs, never more. When you run out of credits, the chat stops."
                : "Credits are only kept for videos that finish."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Assistant({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/15 font-display text-sm font-semibold text-accent-ink" aria-hidden>V</span>
      <div className="min-w-0 flex-1 pt-1 text-[0.9375rem] leading-relaxed">{children}</div>
    </div>
  );
}

const withDownload = (url: string) => `${url}${url.includes("?") ? "&" : "?"}download=1`;

function JobMessage({ job }: { job: PublicJob }) {
  const file = job.fileUrl ?? `/api/video-jobs/${job.id}/file`;
  if (job.phase === "ready" && job.hasFile) {
    return (
      <Assistant>
        <p>{job.version > 1 ? `Here’s version ${job.version}.` : "Your video is ready."}</p>
        <div className="mt-3 overflow-hidden rounded-2xl bg-black ring-1 ring-line">
          <video src={file} controls playsInline preload="metadata" className="mx-auto max-h-[60vh] w-full bg-black" style={{ aspectRatio: job.options.aspect.replace(":", " / ") }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href={withDownload(file)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm text-bg"><Download className="size-4" aria-hidden /> Download</a>
          <span className="text-xs text-muted">
            v{job.version}
            {job.cost?.charged != null ? ` · ${job.cost.charged} credit${job.cost.charged === 1 ? "" : "s"}` : ""} · AI-generated — label it as such where platforms require.
          </span>
        </div>
        {job.detail.includes("charged") && <p className="mt-1 text-xs text-muted">{job.detail.replace("Preview it below or download the file. ", "")}</p>}
      </Assistant>
    );
  }
  const credits = job.stopCode === "out_of_credits";
  const pct = job.progress ? Math.round((job.progress.done / job.progress.total) * 100) : null;
  return (
    <Assistant>
      <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
        <p className="flex items-center gap-2 font-medium">
          {job.active ? (
            <Loader2 className="size-4 animate-spin text-accent-ink" aria-hidden />
          ) : credits ? (
            <Wallet className="size-4 text-accent-ink" aria-hidden />
          ) : (
            <AlertCircle className="size-4 text-danger" aria-hidden />
          )}
          {job.label}
        </p>
        <p className="mt-1 text-sm text-muted">{job.detail}</p>
        {!job.active && job.partialUrl && (
          <div className="mt-3">
            <p className="text-sm">The part finished before it stopped was saved. It isn’t the full video.</p>
            <video src={job.partialUrl} controls playsInline preload="metadata" className="mt-2 max-h-[40vh] w-full rounded-xl bg-black" />
            <a href={withDownload(job.partialUrl)} className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm"><Download className="size-4" aria-hidden /> Saved part</a>
          </div>
        )}
        {job.active && (
          <>
            <div className="mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
              <div className={cn("h-full rounded-full bg-accent transition-[width] duration-700", pct === null && "w-1/3 animate-pulse")} style={pct !== null ? { width: `${Math.max(6, pct)}%` } : undefined} />
            </div>
            <p className="mt-2 text-xs text-muted">Usually 3–8 minutes. You can stay here — the video will appear in this chat.</p>
          </>
        )}
      </div>
    </Assistant>
  );
}

/** Shown above the locked input: the chat has stopped because the customer is out of credits. */
function OutOfCreditsPanel({ state, wallet, onCheck }: { state: OutOfCredits; wallet: ChatCredits; onCheck: () => void }) {
  const exportShort = state.unit === "export";
  const current = haveOf(wallet);
  const have = exportShort ? Math.min(state.have.export, current.export) : Math.min(state.have.generation, wallet.available === null ? state.have.generation : current.generation);
  const need = exportShort ? state.need.export : state.need.generation;
  const amount = (n: number) => (exportShort ? `${n / 4} min of export` : `${n} credit${n === 1 ? "" : "s"}`);
  return (
    <div role="alert" className="mb-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3.5 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Wallet className="size-4 text-accent-ink" aria-hidden /> {exportShort ? "You’re out of export time" : "You’re out of credits"}
      </p>
      <p className="mt-1 text-ink-2">
        {state.why === "stopped"
          ? `This video needs more ${exportShort ? "export time" : "credits"} than you have, so we stopped it and this chat is paused.`
          : need > 0
            ? `The next video needs ${amount(need)} and you have ${exportShort ? `${have / 4} min` : have}, so this chat is paused.`
            : `You have ${amount(have)} left, so this chat is paused.`}{" "}
        {state.prompt ? "Your message is saved and will be back in the box once you’ve added credits." : "Nothing more will be made or charged until you add credits."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/pricing" className="inline-flex h-9 items-center rounded-full bg-accent px-4 font-medium text-on-accent">See plans</Link>
        <Link href="/settings?tab=billing" className="inline-flex h-9 items-center rounded-full border border-line-strong px-4">Your credits</Link>
        <button type="button" onClick={onCheck} className="inline-flex h-9 items-center rounded-full px-3 text-muted underline-offset-4 hover:underline">I’ve added credits — check again</button>
      </div>
    </div>
  );
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 appearance-none rounded-full border border-line bg-transparent pl-3 pr-7 text-xs text-ink-2">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 opacity-60" aria-hidden />
    </label>
  );
}
