"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle, ArrowUp, AudioLines, CheckCircle2, ChevronDown, Clapperboard, Clock, Download, FileText, Film, History, Loader2, Plus, Scissors, Sparkles, Wallet, Wand2, X } from "lucide-react";
import { TimelineEditor } from "@/components/projects/TimelineEditor";
import { takePendingChat } from "@/lib/chat-handoff";
import { cn } from "@/lib/cn";
import { ACCEPT_ATTRIBUTE } from "@/lib/storage/config";
import { editFromPlan, formatTime } from "@/lib/timeline";
import { uploadFootage } from "@/lib/upload-footage";
import type { PublicClaudeJob } from "@/lib/claude/public";

export type ChatSummary = { id: string; title: string; createdAt: string };
export type ChatWalletState = { balance: number; exportsToday: number; exportLimit: number };

type Kind = "caption_only" | "hybrid" | "full_motion" | "other";
type Aspect = "9:16" | "16:9" | "1:1" | "4:5";
type Turn =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "job"; job: PublicClaudeJob }
  | { id: string; kind: "error"; text: string; code?: string }
  /** A free answer from VIVI (a question, not an edit). */
  | { id: string; kind: "reply"; text: string; suggestions: string[] };

/** What a new export costs in credits (Opus-planned styles cost 1.5). */
/** Credits for an export: motion styles run on Opus (1.5) only when the video is longer than 30 seconds. */
const exportCost = (kind: Kind, seconds: number | null | undefined) => ((kind === "hybrid" || kind === "full_motion") && (seconds ?? 0) > 30 ? 1.5 : 1);

/** The length of a video file, read in the browser (null when it can't be read). */
function videoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}
const STYLES: readonly (readonly [Kind, string])[] = [["caption_only", "Captions"], ["hybrid", "Hybrid"], ["full_motion", "Full motion"], ["other", "Other edit"]];
const POLL_MS = 5000;
/** Longest message the chat takes (the server allows the same). */
const MAX_MESSAGE = 20_000;
const uid = () => Math.random().toString(36).slice(2);

function turnsFrom(thread: PublicClaudeJob[]): Turn[] {
  return thread.flatMap((j) => [
    { id: `u-${j.id}`, kind: "user" as const, text: j.prompt.replace(/\n\nFormat: \S+$/, "") },
    { id: `j-${j.id}`, kind: "job" as const, job: j },
  ]);
}

/** The chat stopped because the customer can't pay for the next request. */
type OutOfCredits = { need: number; have: number; prompt?: string };

/**
 * The chat: describe an edit and VIVI (Claude) plans it — cuts, captions, motion — right here.
 * Follow-up messages change the plan (the first two changes per export are free). Turning a plan
 * into a video is coming soon: until the renderer ships, the plan is the result.
 */
export function ChatApp({ initialThread, history, enabled, wallet: initialWallet }: {
  initialThread: PublicClaudeJob[];
  history: ChatSummary[];
  enabled: boolean;
  wallet: ChatWalletState | null;
}) {
  const [exportId, setExportId] = useState<string | null>(initialThread[0]?.id ?? null);
  const [title, setTitle] = useState<string | null>(initialThread[0]?.prompt.replace(/\n\nFormat: \S+$/, "").slice(0, 70) ?? null);
  const [chats, setChats] = useState(history);
  const [turns, setTurns] = useState<Turn[]>(() => turnsFrom(initialThread));
  const [text, setText] = useState("");
  const [style, setStyle] = useState<Kind>("caption_only");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [transcript, setTranscript] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  /** Footage for a new export: transcribed in the job's sandbox, so no transcript needs pasting. */
  const [footage, setFootage] = useState<{ name: string; key?: string; progress: number; error?: string; seconds?: number | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [pane, setPane] = useState<"chat" | "editor">("chat");
  /** Footage open in the editor: a local file, never uploaded again or downloaded. */
  const [source, setSource] = useState<{ url: string; name: string } | null>(null);
  const [wallet, setWallet] = useState(initialWallet);
  const [outOfCredits, setOutOfCredits] = useState<OutOfCredits | null>(() =>
    enabled && !initialThread.length && initialWallet && initialWallet.balance < 1 ? { need: 1, have: initialWallet.balance } : null,
  );
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const jobs = turns.flatMap((t) => (t.kind === "job" ? [t.job] : []));
  const exportJob = jobs.find((j) => j.id === exportId) ?? null;
  const waiting = jobs.some((j) => j.status === "queued" || j.status === "running");
  const busy = sending || waiting;
  const canRevise = Boolean(exportJob && exportJob.status === "succeeded");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  // Follow queued or running jobs (a queued job starts by itself when Era is less busy).
  const open = jobs.filter((j) => j.status === "queued" || j.status === "running").map((j) => j.id).join(",");
  useEffect(() => {
    if (!open) return;
    let stopped = false;
    const tick = async () => {
      for (const id of open.split(",")) {
        try {
          const res = await fetch(`/api/claude/jobs/${id}`, { cache: "no-store" });
          if (!res.ok) continue;
          const { job } = (await res.json()) as { job: PublicClaudeJob };
          if (stopped) return;
          setTurns((list) => list.map((t) => (t.kind === "job" && t.job.id === job.id ? { ...t, job } : t)));
        } catch {
          // offline for a moment — next tick
        }
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [open]);

  // Credits: re-read when they may have changed. Out of credits locks the chat until there's enough again.
  const check = useCallback(async () => {
    try {
      const res = await fetch("/api/claude/credits", { cache: "no-store" });
      if (!res.ok) return;
      const c = (await res.json()) as { balance: string; exportsToday: number; exportLimit: number };
      const w = { balance: Number(c.balance), exportsToday: c.exportsToday, exportLimit: c.exportLimit };
      setWallet(w);
      setOutOfCredits((o) => {
        if (!o) return o;
        if (w.balance >= o.need) {
          if (o.prompt) setText((t) => t || o.prompt!);
          return null;
        }
        return { ...o, have: w.balance };
      });
    } catch {
      // offline for a moment
    }
  }, []);

  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  const locked = Boolean(outOfCredits);
  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => void check(), 30_000);
    return () => clearInterval(timer);
  }, [locked, check]);

  // A prompt handed over from the homepage or the Create page lands in the box (sending spends credits, so the customer sends it).
  useEffect(() => {
    if (exportId || !enabled) return;
    const p = takePendingChat();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time handoff from another page
    if (p) setText(p.prompt);
  }, [exportId, enabled]);

  async function submit(body: Record<string, unknown>, prompt: string, isExport: boolean) {
    setSending(true);
    setTurns((list) => [...list, { id: uid(), kind: "user", text: prompt }]);
    try {
      const res = await fetch("/api/claude/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json()) as { job?: PublicClaudeJob; error?: string; code?: string };
      if (!res.ok || !data.job) {
        if (data.code === "insufficient_credits") {
          const m = /needs ([\d.]+) credits and you have ([\d.]+)/.exec(data.error ?? "");
          setOutOfCredits({ need: m ? Number(m[1]) : 1, have: m ? Number(m[2]) : 0, prompt });
          setTurns((list) => list.slice(0, -1));
        } else {
          setTurns((list) => [...list, { id: uid(), kind: "error", text: data.error ?? "Something went wrong.", code: data.code }]);
        }
        return;
      }
      const job = data.job;
      setTurns((list) => [...list, { id: `j-${job.id}`, kind: "job", job }]);
      if (isExport) {
        setExportId(job.id);
        setTitle(prompt.slice(0, 70));
        setChats((c) => [{ id: job.id, title: prompt.slice(0, 70), createdAt: job.createdAt }, ...c.filter((x) => x.id !== job.id)]);
        window.history.replaceState(null, "", `/chat/${job.id}`);
      }
      void check();
    } catch {
      setTurns((list) => [...list, { id: uid(), kind: "error", text: "We couldn't reach the server. Check your connection and try again." }]);
    } finally {
      setSending(false);
    }
  }

  /** Questions are answered for free; only edit requests go to the planner (and spend credits). */
  async function send() {
    const value = text.trim();
    if (!value || busy) return;
    if (!(footage && !exportId)) {
      setSending(true);
      let intent: string = "edit";
      try {
        const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: value, hasProject: Boolean(exportId) }) });
        if (res.ok) {
          const r = (await res.json()) as { intent: string; text: string; suggestions: string[] };
          intent = r.intent;
          if (r.intent === "answer") {
            setText("");
            setTurns((list) => [...list, { id: uid(), kind: "user", text: value }, { id: uid(), kind: "reply", text: r.text, suggestions: r.suggestions ?? [] }]);
            return;
          }
        }
      } catch {
        // offline for a moment: treat it as an edit request below
      } finally {
        setSending(false);
      }
      if (intent === "revise" && exportId && !canRevise) {
        setTurns((list) => [...list, { id: uid(), kind: "user", text: value }, { id: uid(), kind: "reply", text: "Wait for the current plan to finish, then tell me what to change — or start a new chat for another video.", suggestions: [] }]);
        setText("");
        return;
      }
    }
    if (outOfCredits || !enabled) {
      if (!enabled) setTurns((list) => [...list, { id: uid(), kind: "user", text: value }, { id: uid(), kind: "reply", text: "Editing with VIVI isn't switched on yet — but ask me anything about Era in the meantime.", suggestions: [] }]);
      if (!enabled) setText("");
      return;
    }
    if (!exportId) {
      const cost = exportCost(style, footage?.seconds);
      if (wallet && wallet.balance < cost) return setOutOfCredits({ need: cost, have: wallet.balance, prompt: value });
      setText("");
      if (footage && !footage.key) return; // still uploading
      const extra = {
        ...(footage?.key ? { media: { key: footage.key, name: footage.name } } : transcript.trim() ? { transcript: transcript.trim() } : {}),
        ...(footage?.seconds ? { durationSeconds: footage.seconds } : {}),
      };
      setFootage(null);
      return void submit({ type: "export", kind: style, prompt: `${value}\n\nFormat: ${aspect}`, ...extra }, value, true);
    }
    if (!canRevise) return;
    setText("");
    void submit({ type: "revision", parentJobId: exportId, prompt: value }, value, false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  /** The box stays open for questions; edits are gated in send(). */
  const inputLocked = busy;
  const placeholder = !enabled
    ? "Ask VIVI anything about Era…"
    : locked
      ? "You're out of credits — you can still ask questions."
      : busy
        ? "VIVI is planning your edit…"
        : exportId
          ? canRevise
            ? "Ask for changes — e.g. “make the captions yellow and the hook shorter”"
            : "Start a new chat for another edit"
          : "Describe the edit you want…";
  const revisionsUsed = jobs.filter((j) => j.type === "revision" && j.status !== "failed" && j.status !== "cancelled").length;
  const empty = turns.length === 0;
  const planJob = [...jobs].reverse().find((j) => j.status === "succeeded" && isPlan(j.plan)) ?? null;

  /** The editor sends its cut list here: it lands in the box, ready to send to VIVI. */
  function fromEditor(instructions: string) {
    setText(instructions);
    setPane("chat");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function openLocal(file: File) {
    setSource((s) => {
      if (s) URL.revokeObjectURL(s.url);
      return { url: URL.createObjectURL(file), name: file.name };
    });
  }
  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);

  return (
    <div className="flex h-[calc(100dvh-69px)] min-h-[32rem] flex-col lg:flex-row">
      {/* History drawer */}
      {drawer && (
        <>
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-bg shadow-2xl" aria-label="Your chats">
            <div className="flex items-center gap-2 p-3">
              <Link href="/chat" onClick={() => setDrawer(false)} className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-line-strong px-3 text-sm font-medium hover:border-ink">
                <Plus className="size-4" aria-hidden /> New chat
              </Link>
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="flex size-10 items-center justify-center rounded-xl hover:bg-surface">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <p className="t-label px-4 pb-1 pt-2 text-muted">Recent</p>
            <ul className="flex-1 overflow-y-auto px-2 pb-4">
              {chats.length === 0 && <li className="px-2 py-2 text-sm text-muted">Your edits will appear here.</li>}
              {chats.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/chat/${c.id}`}
                    onClick={() => setDrawer(false)}
                    aria-current={c.id === exportId ? "page" : undefined}
                    className={cn("block truncate rounded-lg px-3 py-2 text-sm", c.id === exportId ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-raised")}
                  >
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/projects" className="border-t border-line px-4 py-3 text-sm text-muted hover:text-ink">All projects →</Link>
          </aside>
          <button type="button" aria-label="Close history" className="fixed inset-0 z-40 bg-black/40" onClick={() => setDrawer(false)} />
        </>
      )}

      {/* Phone: switch between the chat and the editor */}
      <div role="tablist" aria-label="Workspace" className="flex shrink-0 gap-1 border-b border-line p-1.5 lg:hidden">
        {(["chat", "editor"] as const).map((p) => (
          <button key={p} type="button" role="tab" aria-selected={pane === p} onClick={() => setPane(p)}
            className={cn("h-9 flex-1 rounded-lg text-sm font-medium capitalize", pane === p ? "chat-user text-white" : "text-muted hover:bg-surface")}>
            {p}
          </button>
        ))}
      </div>

      {/* Chat, on the left */}
      <section className={cn("chat-wash relative min-h-0 flex-col border-line lg:flex lg:w-[26rem] lg:shrink-0 lg:border-r xl:w-[28rem]", pane === "chat" ? "flex flex-1 lg:flex-none" : "hidden")} aria-label="Chat">
        <div className="flex items-center gap-2 border-b border-line/70 px-3 py-2.5">
          <span className="chat-avatar flex size-8 shrink-0 items-center justify-center rounded-full p-[2px]" aria-hidden>
            <span className="flex size-full items-center justify-center rounded-full bg-bg font-display text-sm font-bold">V</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight">VIVI</p>
            <p className="truncate text-xs text-muted">{busy ? "Working on your edit…" : title ?? "New chat"}</p>
          </div>
          <button type="button" onClick={() => setDrawer(true)} aria-label="Your chats" className="flex size-9 items-center justify-center rounded-lg hover:bg-surface">
            <History className="size-4" aria-hidden />
          </button>
          <Link href="/chat" aria-label="New chat" className="flex size-9 items-center justify-center rounded-lg hover:bg-surface">
            <Plus className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="px-3 py-5">
            {empty && (
              <div className="chat-in pt-[6vh] text-center">
                <span className="chat-avatar mx-auto flex size-14 items-center justify-center rounded-2xl p-[2px]">
                  <span className="flex size-full items-center justify-center rounded-[14px] bg-bg"><Sparkles className="size-6 text-accent-ink" aria-hidden /></span>
                </span>
                <h1 className="t-h3 mt-4">What should we edit?</h1>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Ask me anything about Era, or describe an edit however you like — “make it professional”, a full script, a list of notes. I read your footage and plan the cuts, captions and motion; fine-tune it by hand in the editor. Questions are free.</p>
                {(
                  <ul className="mx-auto mt-6 grid gap-2">
                    {["Make this professional for LinkedIn", "Fast word-by-word captions, key words in yellow", "Cut the dead air and add punch-in zooms on the key lines", "How do credits work?"].map((ex, i) => (
                      <li key={ex} className="chat-in" style={{ animationDelay: `${80 + i * 60}ms` }}>
                        <button type="button" onClick={() => { setText(ex); inputRef.current?.focus(); }} className="w-full rounded-xl border border-line bg-raised/70 px-3.5 py-2.5 text-left text-sm text-ink-2 backdrop-blur transition hover:-translate-y-px hover:border-accent/60 hover:text-ink">{ex}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <ol className="space-y-5">
              {turns.map((t) => (
                <li key={t.id} className="chat-in">
                  {t.kind === "user" && (
                    <div className="flex justify-end">
                      <p className="chat-user max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-4 py-2.5 text-[0.9375rem] text-white shadow-[0_10px_30px_-12px_rgba(217,70,239,0.6)]">{t.text}</p>
                    </div>
                  )}
                  {t.kind === "job" && (
                    <JobMessage
                      job={t.job}
                      exportJob={turns.find((x): x is Extract<Turn, { kind: "job" }> => x.kind === "job" && x.job.id === t.job.rootId)?.job ?? null}
                      latest={t.job.id === planJob?.id}
                      onChange={(job) => setTurns((list) => list.map((x) => (x.kind === "job" && x.job.id === job.id ? { ...x, job } : x)))}
                    />
                  )}
                  {t.kind === "reply" && (
                    <Assistant>
                      <p className="whitespace-pre-wrap">{t.text}</p>
                      {t.suggestions.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {t.suggestions.map((q) => (
                            <button key={q} type="button" onClick={() => { setText(q); inputRef.current?.focus(); }}
                              className="rounded-full border border-line bg-raised/70 px-3 py-1 text-xs text-ink-2 transition hover:border-accent/60 hover:text-ink">{q}</button>
                          ))}
                        </div>
                      )}
                    </Assistant>
                  )}
                  {t.kind === "error" && (
                    <Assistant>
                      <p className="flex items-start gap-2 text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {t.text}</p>
                      {(t.code === "high_demand" || t.code === "daily_export_limit") && <p className="mt-1 text-sm text-muted">Nothing was charged.</p>}
                    </Assistant>
                  )}
                </li>
              ))}
              {sending && (
                <li className="chat-in">
                  <Assistant><span className="chat-dots inline-flex items-center gap-1 py-1" aria-label="VIVI is working"><span className="size-2 rounded-full bg-accent" /><span className="size-2 rounded-full bg-[#d946ef]" /><span className="size-2 rounded-full bg-track-motion" /></span></Assistant>
                </li>
              )}
            </ol>
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-line/70 bg-bg/70 px-3 pb-3 pt-2.5 backdrop-blur">
          {outOfCredits && enabled && <OutOfCreditsPanel state={outOfCredits} onCheck={() => void check()} />}
          {!exportId && showTranscript && !footage && (
            <div className="mb-2">
              <label htmlFor="chat-transcript" className="text-xs text-muted">Transcript with times (optional) — e.g. “0.00 Today I want to show you…”</label>
              <textarea id="chat-transcript" value={transcript} onChange={(e) => setTranscript(e.target.value)} maxLength={200_000} rows={3} disabled={inputLocked}
                className="mt-1 block w-full resize-y rounded-xl border border-line bg-raised px-3 py-2 text-sm outline-none focus:border-[var(--focus)]" />
            </div>
          )}
          <div className={cn("rounded-[20px] p-2.5", inputLocked ? "border border-line bg-raised" : "chat-ring")}>
            <label htmlFor="chat-input" className="sr-only">Message</label>
            <textarea
              id="chat-input"
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={MAX_MESSAGE}
              disabled={inputLocked}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              className="block max-h-[200px] w-full resize-none bg-transparent px-2 py-1.5 text-[1rem] leading-relaxed outline-none placeholder:text-muted disabled:cursor-not-allowed"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {!exportId && (
                <>
                  <Pick label="Style" value={style} onChange={(v) => setStyle(v as Kind)} options={STYLES.map(([k, l]) => [k, `${l} · ${exportCost(k, footage?.seconds)} cr`])} />
                  <Pick label="Shape" value={aspect} onChange={(v) => setAspect(v as Aspect)} options={[["9:16", "9:16"], ["16:9", "16:9"], ["1:1", "1:1"], ["4:5", "4:5"]]} />
                  <input
                    ref={fileRef}
                    type="file"
                    accept={ACCEPT_ATTRIBUTE}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      openLocal(file);
                      setFootage({ name: file.name, progress: 0 });
                      void videoDuration(file).then((seconds) => setFootage((f) => (f?.name === file.name ? { ...f, seconds } : f)));
                      uploadFootage(file, (progress) => setFootage((f) => (f ? { ...f, progress } : f)))
                        .then((key) => setFootage((f) => (f?.name === file.name ? { ...f, key, progress: 1 } : f)))
                        .catch((err: Error) => setFootage((f) => (f?.name === file.name ? { ...f, error: err.message } : f)));
                    }}
                  />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={inputLocked} className="inline-flex h-8 max-w-[12rem] items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2">
                    <Film className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">
                      {!footage ? "Footage" : footage.error ? `Upload failed — ${footage.error}` : footage.key ? footage.name : `Uploading ${Math.round(footage.progress * 100)}%`}
                    </span>
                  </button>
                  {footage && (
                    <button type="button" onClick={() => setFootage(null)} aria-label="Remove footage" className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface">
                      <X className="size-3.5" aria-hidden />
                    </button>
                  )}
                  {!footage && (
                    <button type="button" onClick={() => setShowTranscript((s) => !s)} aria-pressed={showTranscript} aria-label="Transcript" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs text-ink-2">
                      <FileText className="size-3.5" aria-hidden />
                    </button>
                  )}
                </>
              )}
              {exportId && canRevise && (
                <span className="inline-flex items-center gap-1.5 px-1 text-xs text-muted">
                  <Wand2 className="size-3.5" aria-hidden /> {revisionsUsed < 2 ? `${2 - revisionsUsed} free change${revisionsUsed === 1 ? "" : "s"} left` : "Changes 0.5 cr"}
                </span>
              )}
              {exportId && !canRevise && !busy && <Link href="/chat" className="px-2 text-xs font-medium underline">New chat</Link>}
              <button type="button" onClick={() => void send()} disabled={inputLocked || !text.trim() || Boolean(footage && !footage.key)} aria-label="Send"
                className="chat-user ml-auto flex size-9 items-center justify-center rounded-full text-white shadow-[0_8px_24px_-8px_rgba(217,70,239,0.7)] transition-transform active:scale-90 disabled:opacity-35">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />}
              </button>
            </div>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted">
            {wallet ? `${wallet.balance} credits · ${wallet.exportsToday}/${wallet.exportLimit} exports today · ` : ""}An export costs 1 credit (1.5 for motion over 30 s). Nothing renders until you approve its storyboard.
          </p>
        </div>
      </section>

      {/* Editor, on the right */}
      <section className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#0B0B0D] p-3 text-white lg:block lg:p-4", pane === "editor" ? "block" : "hidden")} aria-label="Editor">
        {source ? (
          <TimelineEditor
            key={`${source.url}-${planJob?.id ?? "none"}`}
            src={source.url}
            fileName={source.name}
            storageKey={`era-chat-edit-${planJob?.id ?? exportId ?? "new"}-${source.name}`}
            initial={(d) => editFromPlan(planJob?.plan as Plan | null, d)}
            onSendToChat={enabled ? fromEditor : undefined}
            onClose={() => setSource(null)}
            className="mt-0"
          />
        ) : (
          <PlanBoard job={planJob} onOpen={openLocal} />
        )}
      </section>
    </div>
  );
}

function Assistant({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="chat-avatar mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full p-[2px]" aria-hidden>
        <span className="flex size-full items-center justify-center rounded-full bg-bg font-display text-sm font-bold">V</span>
      </span>
      <div className="min-w-0 flex-1 pt-1 text-[0.9375rem] leading-relaxed">{children}</div>
    </div>
  );
}

type Plan = {
  error?: string;
  /** VIVI's answer to a question (no plan). */
  reply?: string;
  title?: string;
  duration?: number;
  clips?: unknown[];
  captions?: { start: number; end: number; text: string; template?: string }[];
  overlays?: unknown[];
  storyboard?: { time: number; caption?: string; visual?: string }[];
  notes?: string;
};

/** A real edit plan (not an error or a chat reply). */
function isPlan(plan: unknown): boolean {
  const p = plan as Plan | null;
  return Boolean(p && typeof p === "object" && !p.error && !p.reply && Array.isArray(p.clips));
}

const TRACKS = [
  { key: "clips", label: "Video", color: "bg-track-footage" },
  { key: "captions", label: "Captions", color: "bg-track-caption" },
  { key: "overlays", label: "Motion", color: "bg-track-motion" },
] as const;

/**
 * The editor before footage is open: VIVI's latest plan laid out as timeline tracks, and a way to
 * open the footage from this device to cut it by hand (it is read locally, not uploaded again).
 */
function PlanBoard({ job, onOpen }: { job: PublicClaudeJob | null; onOpen: (file: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const plan = (job?.plan ?? null) as Plan | null;
  const clips = (plan?.clips ?? []) as { in?: number; out?: number }[];
  const sourceEnd = Math.max(1, plan?.duration ?? 0, ...clips.map((c) => c.out ?? 0), ...(plan?.captions ?? []).map((c) => c.end ?? 0));
  const rows: Record<(typeof TRACKS)[number]["key"], { start: number; end: number; label: string }[]> = {
    clips: clips.flatMap((c, i) => (typeof c.in === "number" && typeof c.out === "number" ? [{ start: c.in, end: c.out, label: `Clip ${i + 1}` }] : [])),
    captions: (plan?.captions ?? []).map((c) => ({ start: c.start, end: c.end, label: c.text })),
    overlays: ((plan?.overlays ?? []) as { start?: number; end?: number; type?: string; detail?: string }[]).flatMap((o) =>
      typeof o.start === "number" && typeof o.end === "number" ? [{ start: o.start, end: o.end, label: o.detail ?? o.type ?? "" }] : []),
  };
  const open = (
    <>
      <input ref={ref} type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onOpen(f); }} />
      <button type="button" onClick={() => ref.current?.click()} className="chat-user inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium text-white">
        <Scissors className="size-4" aria-hidden /> {job ? "Open footage to cut by hand" : "Open footage in the editor"}
      </button>
    </>
  );
  if (!plan || !job) {
    return (
      <div className="flex h-full min-h-[24rem] flex-col items-center justify-center rounded-[22px] border border-white/10 bg-[#0E0E10] p-8 text-center">
        <span className="chat-avatar flex size-14 items-center justify-center rounded-2xl p-[2px]"><span className="flex size-full items-center justify-center rounded-[14px] bg-[#0E0E10]"><Clapperboard className="size-6" aria-hidden /></span></span>
        <h2 className="mt-4 text-lg font-semibold">Your editor</h2>
        <p className="mt-2 max-w-md text-sm text-white/60">Attach footage in the chat and VIVI’s cut opens here on a timeline. Split, trim, reorder and add text by hand, then send your cut back to VIVI or export it.</p>
        <div className="mt-6">{open}</div>
        <p className="mt-3 text-xs text-white/40">Opening a file here only reads it in your browser — it isn’t uploaded or charged.</p>
      </div>
    );
  }
  return (
    <div className="rounded-[22px] border border-white/10 bg-[#0E0E10]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Clapperboard className="size-4 shrink-0 text-accent" aria-hidden />
          <h2 className="truncate font-medium">{plan.title ?? "Edit plan"}</h2>
        </div>
        {open}
      </div>
      <div className="p-4 sm:p-5">
        <div className="mb-2 flex justify-between font-mono text-[11px] text-white/40"><span>0:00.0</span><span>{formatTime(sourceEnd)}</span></div>
        <div className="grid gap-2">
          {TRACKS.map((tr) => (
            <div key={tr.key} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
              <span className="text-xs text-white/55">{tr.label}</span>
              <div className="relative h-9 overflow-hidden rounded-lg bg-white/[0.04]">
                {rows[tr.key].map((r, i) => (
                  <span key={i} title={`${formatTime(r.start)}–${formatTime(r.end)} ${r.label}`}
                    className={cn("chat-in absolute inset-y-1 truncate rounded-md px-1.5 text-[10px] leading-7 text-white/95", tr.color)}
                    style={{ left: `${(r.start / sourceEnd) * 100}%`, width: `max(4px, ${((r.end - r.start) / sourceEnd) * 100}%)`, animationDelay: `${i * 25}ms` }}>
                    {r.label}
                  </span>
                ))}
                {!rows[tr.key].length && <span className="absolute inset-0 flex items-center px-3 text-[11px] text-white/30">—</span>}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-white/45">Times are in the source footage. Open the footage to see this cut on the editable timeline.</p>
        <div className="mt-5 rounded-2xl bg-bg p-3 text-ink"><Storyboard job={job} exportJob={null} /></div>
      </div>
    </div>
  );
}

/** The preview still closest to a moment of the plan (stills are evenly spaced through the footage). */
function nearestStill(times: number[], t: number): number | null {
  if (!times.length) return null;
  let best = 0;
  for (let i = 1; i < times.length; i++) if (Math.abs(times[i] - t) < Math.abs(times[best] - t)) best = i;
  return best;
}

/**
 * Six key moments of the finished video, to check before anything is rendered: a still from the footage
 * (when there is footage) with the plan's on-screen text, or the plan's description of the frame.
 */
function Storyboard({ job, exportJob, compact }: { job: PublicClaudeJob; exportJob: PublicClaudeJob | null; compact?: boolean }) {
  const plan = job.plan as Plan | null;
  const frames = (plan?.storyboard ?? []).filter((f) => typeof f?.time === "number").slice(0, 6);
  if (!frames.length) return null;
  const times = exportJob?.previewTimes ?? job.previewTimes ?? [];
  return (
    <figure className="mt-3">
      <figcaption className="text-sm font-medium">Storyboard</figcaption>
      <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {frames.map((f, i) => {
          const still = nearestStill(times, f.time);
          return (
            <li key={i} className="overflow-hidden rounded-xl border border-line bg-bg">
              <div className="relative aspect-video bg-surface">
                {still !== null ? (
                  // eslint-disable-next-line @next/next/no-img-element -- private, per-user image served by our own route
                  <img src={`/api/claude/jobs/${job.rootId}/frames/${still}`} alt={f.visual ?? `Frame at ${f.time.toFixed(1)} seconds`} className="size-full object-cover" loading="lazy" />
                ) : compact && f.caption ? null : (
                  <p className="absolute inset-x-0 top-0 line-clamp-2 p-2 text-[11px] leading-snug text-muted">{f.visual ?? "—"}</p>
                )}
                {f.caption && <p className="absolute inset-x-2 bottom-2 rounded bg-black/70 px-1.5 py-0.5 text-center text-[11px] font-semibold text-white">{f.caption}</p>}
              </div>
              <p className="px-2 py-1.5 font-mono text-[11px] text-muted">{f.time.toFixed(1)}s</p>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/** Approve the storyboard: the plan is queued for rendering, once. */
function RenderPanel({ job, latest, onChange }: { job: PublicClaudeJob; latest: boolean; onChange: (job: PublicClaudeJob) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function approve() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/claude/jobs/${job.id}/approve`, { method: "POST" });
      const data = (await res.json()) as { job?: PublicClaudeJob; error?: string };
      if (res.ok && data.job) onChange(data.job);
      else setError(data.error ?? "That didn't work. Please try again.");
    } catch {
      setError("We couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const approved = job.approval === "approved";
  return (
    <div role="note" className="mt-3 flex items-start gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-3.5">
      {approved ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden /> : <Clapperboard className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />}
      <div className="min-w-0 flex-1">
        {job.download ? (
          <>
            <p className="font-medium">Your video is ready</p>
            <p className="mt-0.5 text-sm text-muted">Download it within 7 days; it’s deleted 24 hours after your first download.</p>
          </>
        ) : approved ? (
          <>
            <p className="font-medium">{job.render === "rendering" ? "Rendering…" : job.render === "failed" ? "The render didn’t finish" : "Approved for rendering"}</p>
            <p className="mt-0.5 text-sm text-muted">
              {job.render === "failed" ? "Our team has been told and will run it again." : "It renders once, exactly as approved. To change it, ask for a revision and approve the new plan."}
            </p>
          </>
        ) : latest ? (
          <>
            <p className="font-medium">Check the storyboard, then approve</p>
            <p className="mt-0.5 text-sm text-muted">Nothing is rendered until you approve. Want something different? Ask for a change first.</p>
          </>
        ) : (
          <>
            <p className="font-medium">Replaced by a newer plan</p>
            <p className="mt-0.5 text-sm text-muted">Approve the latest plan below to render it.</p>
          </>
        )}
        {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      </div>
      {job.download ? (
        <a href={job.download} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent"><Download className="size-3.5" aria-hidden /> Download</a>
      ) : !approved && latest ? (
        <button type="button" onClick={() => void approve()} disabled={busy} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-60">
          {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null} Approve
        </button>
      ) : null}
    </div>
  );
}

function JobMessage({ job, exportJob, latest, onChange }: { job: PublicClaudeJob; exportJob: PublicClaudeJob | null; latest: boolean; onChange: (job: PublicClaudeJob) => void }) {
  if (job.transcribing) {
    return (
      <Assistant>
        <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium"><AudioLines className="size-4 animate-pulse text-accent-ink" aria-hidden /> Transcribing your footage…</p>
          <p className="mt-1 text-sm text-muted">
            {job.footage ? `“${job.footage}” is` : "Your video is"} being transcribed word by word in a private sandbox, then VIVI plans the edit. Longer videos take a few minutes; you can leave this page.
          </p>
        </div>
      </Assistant>
    );
  }
  if (job.status === "queued" || job.status === "running") {
    return (
      <Assistant>
        <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium">
            {job.status === "queued" ? <Clock className="size-4 text-accent-ink" aria-hidden /> : <Loader2 className="size-4 animate-spin text-accent-ink" aria-hidden />}
            {job.status === "queued" ? "In the queue" : "Planning your edit…"}
          </p>
          <p className="mt-1 text-sm text-muted">{job.status === "queued" ? job.queued ?? "It will start automatically." : "This usually takes under a minute."}</p>
        </div>
      </Assistant>
    );
  }
  if (job.status !== "succeeded") {
    return (
      <Assistant>
        <div role="status" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium"><AlertCircle className="size-4 text-danger" aria-hidden /> {job.status === "cancelled" ? "Cancelled" : "VIVI couldn’t plan this edit"}</p>
          <p className="mt-1 text-sm text-muted">{job.error ?? "Please try again."}{job.refunded ? " Your credits were returned." : ""}</p>
        </div>
      </Assistant>
    );
  }
  const plan = (job.plan ?? null) as Plan | null;
  if (plan?.reply) return <Assistant><p className="whitespace-pre-wrap">{plan.reply}</p></Assistant>;
  if (plan?.error) {
    return <Assistant><p>{plan.error}</p>{job.refunded ? null : <p className="mt-1 text-xs text-muted">{job.credits} credits</p>}</Assistant>;
  }
  const captions = plan?.captions ?? [];
  return (
    <Assistant>
      <p>{job.type === "revision" ? "Here’s the updated plan." : "Your edit plan is ready."}</p>
      <div className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
        {plan ? (
          <>
            <p className="font-medium">{plan.title ?? "Edit plan"}</p>
            <p className="mt-1 text-sm text-muted">
              {[plan.duration ? `${plan.duration}s` : null, plan.clips ? `${plan.clips.length} cut${plan.clips.length === 1 ? "" : "s"}` : null,
                `${captions.length} caption${captions.length === 1 ? "" : "s"}`, plan.overlays?.length ? `${plan.overlays.length} motion element${plan.overlays.length === 1 ? "" : "s"}` : null]
                .filter(Boolean).join(" · ")}
            </p>
            {captions.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {captions.slice(0, 5).map((c, i) => (
                  <li key={i} className="flex gap-3"><span className="w-20 shrink-0 font-mono text-xs text-muted">{c.start.toFixed(1)}–{c.end.toFixed(1)}s</span><span>{c.text}</span></li>
                ))}
                {captions.length > 5 && <li className="text-xs text-muted">+ {captions.length - 5} more</li>}
              </ul>
            )}
            {plan.notes && <p className="mt-3 text-sm text-ink-2">{plan.notes}</p>}
            <Storyboard job={job} exportJob={exportJob} compact />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted">Show the full plan</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-bg p-3 font-mono text-xs">{JSON.stringify(plan, null, 2)}</pre>
            </details>
          </>
        ) : (
          <p className="whitespace-pre-wrap text-sm">{job.text}</p>
        )}
      </div>
      {job.approval ? <RenderPanel job={job} latest={latest} onChange={onChange} /> : null}
      <p className="mt-2 text-xs text-muted">{job.credits === "0" ? "Free change" : `${job.credits} credit${job.credits === "1" ? "" : "s"}`}</p>
    </Assistant>
  );
}

/** Shown above the locked input: the chat has stopped because the customer is out of credits. */
function OutOfCreditsPanel({ state, onCheck }: { state: OutOfCredits; onCheck: () => void }) {
  return (
    <div role="alert" className="mb-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3.5 text-sm">
      <p className="flex items-center gap-2 font-medium"><Wallet className="size-4 text-accent-ink" aria-hidden /> You’re out of credits</p>
      <p className="mt-1 text-ink-2">
        This needs {state.need} credit{state.need === 1 ? "" : "s"} and you have {state.have}, so this chat is paused.{" "}
        {state.prompt ? "Your message is saved and will be back in the box once you’ve added credits." : "Nothing more will be made or charged until you add credits."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/pricing" className="inline-flex h-9 items-center rounded-full bg-accent px-4 font-medium text-on-accent">See plans</Link>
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
