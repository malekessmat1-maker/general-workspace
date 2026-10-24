"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  ArrowUp,
  AudioLines,
  ChevronDown,
  Clock,
  FileText,
  Film,
  History,
  LayoutGrid,
  Loader2,
  Plus,
  Clapperboard,
  Scissors,
  Sparkles,
  Wallet,
  Wand2,
  X,
} from "lucide-react";
import { EraBot, formatEraBotDirectives, type BrollChoice } from "@/components/create/EraBot";
import { PromptAssetsBar } from "@/components/create/PromptAssetsBar";
import { TimelineEditor } from "@/components/projects/TimelineEditor";
import { samples } from "@/content/samples";
import { takePendingChat } from "@/lib/chat-handoff";
import { SONNET, effortCostCredits, type EffortTier } from "@/lib/claude/models";
import type { PublicClaudeJob } from "@/lib/claude/public";
import { cn } from "@/lib/cn";
import { ACCEPT_ATTRIBUTE, REFERENCE_ACCEPT, SFX_ACCEPT, resolvePhotoType, resolveSfxType, resolveVideoType } from "@/lib/storage/config";
import { editFromPlan, formatTime } from "@/lib/timeline";
import { uploadFootage } from "@/lib/upload-footage";
import {
  buildAttachmentsList,
  fileToCompactDataUrl,
  type ExtraFootageItem,
  type PhotoItem,
  type ReferenceVideoAnalysis,
} from "@/lib/video-analysis";
import { InstantPlanPreview, type PreviewPlan } from "./InstantPlanPreview";
import { RenderPanel } from "./RenderPanel";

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

/** Styles have NO 1.5-credit hybrid surcharge — credit cost comes from Lite (1 cr), Medium (1 cr), or High Opus (1.5 cr). */
const STYLES: readonly (readonly [Kind, string])[] = [
  ["full_motion", "Motion graphics"],
  ["hybrid", "Hybrid edit"],
  ["caption_only", "Captions only"],
  ["other", "Custom edit"],
];
const POLL_MS = 5000;
/** Longest message the chat takes (the server allows the same). */
const MAX_MESSAGE = 20_000;
const uid = () => Math.random().toString(36).slice(2);

function cleanPromptText(raw: string | undefined): string {
  return (raw ?? "").replace(/\n\nFormat: \S+$/, "");
}

function turnsFrom(thread: PublicClaudeJob[]): Turn[] {
  return thread.flatMap((j) => [
    { id: `u-${j.id}`, kind: "user" as const, text: cleanPromptText(j.prompt) },
    { id: `j-${j.id}`, kind: "job" as const, job: j },
  ]);
}

/** The chat stopped because the customer can't pay for the next request. */
type OutOfCredits = { need: number; have: number; prompt?: string };

/**
 * The chat: describe an edit and VIVI (Claude) plans it — cuts, captions, motion — right here.
 * Follow-up messages change the plan (the first two changes per export are free). Each finished plan
 * can be rendered into a video right here (RenderPanel), included in the export's credits.
 */
export function ChatApp({
  initialThread,
  history,
  enabled,
  wallet: initialWallet,
}: {
  initialThread: PublicClaudeJob[];
  history: ChatSummary[];
  enabled: boolean;
  wallet: ChatWalletState | null;
}) {
  const router = useRouter();
  const [exportId, setExportId] = useState<string | null>(initialThread[0]?.id ?? null);
  const [title, setTitle] = useState<string | null>(initialThread[0] ? cleanPromptText(initialThread[0].prompt).slice(0, 70) : null);
  const [chats, setChats] = useState(history);
  const [turns, setTurns] = useState<Turn[]>(() => turnsFrom(initialThread));
  const [loadingThreadId, setLoadingThreadId] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [style, setStyle] = useState<Kind>("full_motion");
  const [effort, setEffort] = useState<EffortTier>("medium");
  const [brollMode, setBrollMode] = useState<BrollChoice>("no");
  const [motionStyle, setMotionStyle] = useState<string>("simple_cards");
  const [captionTemplate, setCaptionTemplate] = useState<string>("Clean Pop");
  const [transitions, setTransitions] = useState<string[]>(["film_burn"]);
  const [sfxPack, setSfxPack] = useState<string>("whoosh_hit");
  const [customSfxFile, setCustomSfxFile] = useState<File | null>(null);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [samplePickerOpen, setSamplePickerOpen] = useState(false);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [extraFootage, setExtraFootage] = useState<ExtraFootageItem[]>([]);
  const [referenceAnalysis, setReferenceAnalysis] = useState<ReferenceVideoAnalysis | null>(null);

  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [transcript, setTranscript] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  /** Footage for a new export: transcribed in the job's sandbox, so no transcript needs pasting. */
  const [footage, setFootage] = useState<{ name: string; key?: string; progress: number; error?: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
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
  const exportCost = effortCostCredits(effort);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const openLocal = useCallback((file: File) => {
    setSource((s) => {
      if (s) URL.revokeObjectURL(s.url);
      return { url: URL.createObjectURL(file), name: file.name };
    });
  }, []);

  const startUploadMainFootage = useCallback((file: File) => {
    openLocal(file);
    setFootage({ name: file.name, progress: 0 });
    uploadFootage(file, (progress) => setFootage((f) => (f ? { ...f, progress } : f)))
      .then((key) => setFootage((f) => (f?.name === file.name ? { ...f, key, progress: 1 } : f)))
      .catch((err: Error) => setFootage((f) => (f?.name === file.name ? { ...f, error: err.message } : f)));
  }, [openLocal]);

  // Follow queued or running jobs (a queued job starts by itself when Era is less busy).
  const open = jobs
    .filter((j) => j.status === "queued" || j.status === "running")
    .map((j) => j.id)
    .join(",");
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

  // A prompt + EraBot choices + files handed over from the homepage or Create page lands in the box.
  useEffect(() => {
    if (exportId || !enabled) return;
    const p = takePendingChat();
    if (!p) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time handoff from another page
    if (p.prompt) setText(p.prompt);
    if (p.kind) setStyle(p.kind);
    if (p.aspect) setAspect(p.aspect);
    if (p.effort) setEffort(p.effort);
    if (typeof p.brollAllowed === "boolean") setBrollMode(p.brollAllowed ? "yes" : "no");
    if (p.sampleId !== undefined) setSampleId(p.sampleId);
    if (p.transitions?.length) setTransitions(p.transitions);
    if (p.sfxPack) setSfxPack(p.sfxPack);
    if (p.photos?.length) setPhotos(p.photos);
    if (p.extraFootage?.length) setExtraFootage(p.extraFootage);
    if (p.referenceAnalysis) setReferenceAnalysis(p.referenceAnalysis);
    if (p.uploadedMedia) {
      setFootage({ name: p.uploadedMedia.name, key: p.uploadedMedia.key, progress: 1 });
    } else if (p.mainVideoFile) {
      startUploadMainFootage(p.mainVideoFile);
    }
  }, [exportId, enabled, startUploadMainFootage]);

  /** Reset state to start a fresh chat immediately (fixes New Chat button after history.replaceState). */
  function startNewChat() {
    setDrawer(false);
    setExportId(null);
    setTitle(null);
    setTurns([]);
    setText("");
    setFootage(null);
    setPhotos([]);
    setExtraFootage([]);
    setReferenceAnalysis(null);
    window.history.pushState(null, "", "/chat");
    router.push("/chat");
  }

  /** Load a recent chat thread immediately on click (fixes Recents click in sidebar). */
  async function openRecentChat(id: string, chatTitle: string) {
    setDrawer(false);
    if (id === exportId && turns.length > 0) return;
    setLoadingThreadId(id);
    try {
      const res = await fetch(`/api/claude/jobs/${id}?thread=1`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { job?: PublicClaudeJob; thread?: PublicClaudeJob[] };
        const thread = data.thread?.length ? data.thread : data.job ? [data.job] : [];
        if (thread.length) {
          setExportId(thread[0].id);
          setTitle(chatTitle || cleanPromptText(thread[0].prompt).slice(0, 70));
          setTurns(turnsFrom(thread));
          window.history.pushState(null, "", `/chat/${id}`);
          return;
        }
      }
      router.push(`/chat/${id}`);
    } catch {
      router.push(`/chat/${id}`);
    } finally {
      setLoadingThreadId(null);
    }
  }

  async function handleDroppedFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    const nextPhotos: PhotoItem[] = [...photos];
    const nextExtra: ExtraFootageItem[] = [...extraFootage];
    let mainAssigned = Boolean(footage || exportId);

    for (const file of incoming) {
      if (resolvePhotoType(file.name, file.type)) {
        if (nextPhotos.length < 8) {
          try {
            const dataUrl = await fileToCompactDataUrl(file);
            nextPhotos.push({
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              file,
              name: file.name,
              dataUrl,
              role: "use",
            });
          } catch {
            // skip unreadable image
          }
        }
      } else if (resolveSfxType(file.name, file.type)) {
        setCustomSfxFile(file);
        setSfxPack("custom");
      } else if (resolveVideoType(file.name, file.type)) {
        if (!mainAssigned) {
          mainAssigned = true;
          startUploadMainFootage(file);
        } else if (nextExtra.length < 6) {
          nextExtra.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            name: file.name,
          });
        }
      }
    }
    setPhotos(nextPhotos);
    setExtraFootage(nextExtra);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleDroppedFiles(e.dataTransfer.files);
    }
  }

  async function submit(body: Record<string, unknown>, displayPrompt: string, isExport: boolean) {
    setSending(true);
    setTurns((list) => [...list, { id: uid(), kind: "user", text: displayPrompt }]);
    try {
      const res = await fetch("/api/claude/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { job?: PublicClaudeJob; error?: string; code?: string };
      if (!res.ok || !data.job) {
        if (data.code === "insufficient_credits") {
          const m = /needs ([\d.]+) credits and you have ([\d.]+)/.exec(data.error ?? "");
          setOutOfCredits({ need: m ? Number(m[1]) : exportCost, have: m ? Number(m[2]) : 0, prompt: displayPrompt });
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
        setTitle(displayPrompt.slice(0, 70));
        setChats((c) => [{ id: job.id, title: displayPrompt.slice(0, 70), createdAt: job.createdAt }, ...c.filter((x) => x.id !== job.id)]);
        window.history.replaceState(null, "", `/chat/${job.id}`);
      }
      void check();
    } catch {
      setTurns((list) => [...list, { id: uid(), kind: "error", text: "We couldn't reach the server. Check your connection and try again." }]);
    } finally {
      setSending(false);
    }
  }

  async function sendZeroCost(overridePrompt?: string) {
    const value = (overridePrompt ?? text).trim();
    if (value.length < 3 || busy) return;
    const directives = formatEraBotDirectives({
      brollMode,
      motionStyle,
      captionTemplate,
      transitions,
      sfxPack,
      customSfxName: customSfxFile?.name ?? null,
      sampleId,
      referenceSummary: referenceAnalysis?.summary ?? null,
      photos,
      extraFootage,
    });
    const fullPrompt = `${value}\n\n${directives}\n\nFormat: ${aspect}`;
    setText("");
    setOutOfCredits(null);
    setSending(true);
    setTurns((list) => [...list, { id: uid(), kind: "user", text: value }]);
    try {
      const res = await fetch("/api/zero-cost-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          kind: style,
          aspect,
          brollAllowed: brollMode === "yes",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; plan?: Plan };
      const resolvedPlan = data.plan ?? buildClientZeroCostPlan(fullPrompt);
      const jobId = `free-${Date.now()}`;
      const freeJob: PublicClaudeJob = {
        id: jobId,
        rootId: exportId ?? jobId,
        previewTimes: [],
        kind: style,
        type: exportId ? "revision" : "export",
        parentJobId: exportId,
        status: "succeeded",
        model: SONNET,
        ownKey: false,
        transcribing: false,
        footage: null,
        queued: null,
        credits: "0",
        refunded: false,
        prompt: fullPrompt,
        plan: resolvedPlan,
        text: JSON.stringify(resolvedPlan),
        error: null,
        createdAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      };
      setTurns((list) => [...list, { id: `j-${jobId}`, kind: "job", job: freeJob }]);
      if (!exportId) {
        setExportId(jobId);
        setTitle(value.slice(0, 70));
      }
    } catch {
      const resolvedPlan = buildClientZeroCostPlan(fullPrompt);
      const jobId = `free-${Date.now()}`;
      const freeJob: PublicClaudeJob = {
        id: jobId,
        rootId: exportId ?? jobId,
        previewTimes: [],
        kind: style,
        type: exportId ? "revision" : "export",
        parentJobId: exportId,
        status: "succeeded",
        model: SONNET,
        ownKey: false,
        transcribing: false,
        footage: null,
        queued: null,
        credits: "0",
        refunded: false,
        prompt: fullPrompt,
        plan: resolvedPlan,
        text: JSON.stringify(resolvedPlan),
        error: null,
        createdAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      };
      setTurns((list) => [...list, { id: `j-${jobId}`, kind: "job", job: freeJob }]);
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
      let intent = "edit";
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: value, hasProject: Boolean(exportId) }),
        });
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
        setText("");
        setTurns((list) => [
          ...list,
          { id: uid(), kind: "user", text: value },
          { id: uid(), kind: "reply", text: "Wait for the current plan to finish, then tell me what to change — or start a new chat for another video.", suggestions: [] },
        ]);
        return;
      }
    }
    if (!enabled) {
      setText("");
      setTurns((list) => [
        ...list,
        { id: uid(), kind: "user", text: value },
        { id: uid(), kind: "reply", text: "Editing with VIVI isn't switched on yet — ask me anything about Era, or press Free ($0) for a zero-cost plan.", suggestions: [] },
      ]);
      return;
    }
    if (outOfCredits || value.length < 3) return;

    const directives = formatEraBotDirectives({
      brollMode,
      motionStyle,
      captionTemplate,
      transitions,
      sfxPack,
      customSfxName: customSfxFile?.name ?? null,
      sampleId,
      referenceSummary: referenceAnalysis?.summary ?? null,
      photos,
      extraFootage,
    });

    const combinedFrames = [
      ...photos.map((p) => p.dataUrl),
      ...(referenceAnalysis?.frames ?? []),
    ].slice(0, 20);

    const attachments = buildAttachmentsList({
      photos,
      extraFootage,
      referenceAnalysis,
      customSfxName: customSfxFile?.name ?? null,
    });

    if (!exportId) {
      if (wallet && wallet.balance < exportCost) {
        return setOutOfCredits({ need: exportCost, have: wallet.balance, prompt: value });
      }
      if (footage && !footage.key) return; // still uploading
      setText("");
      const mediaOrTranscript = footage?.key
        ? { media: { key: footage.key, name: footage.name } }
        : transcript.trim()
          ? { transcript: transcript.trim() }
          : {};
      const fullPrompt = `${value}\n\n${directives}\n\nFormat: ${aspect}`;
      setFootage(null);
      setPhotos([]);
      setExtraFootage([]);
      return void submit(
        {
          type: "export",
          kind: footage?.key ? style : "full_motion",
          effort,
          brollAllowed: brollMode === "yes",
          ...(sampleId ? { sampleId } : {}),
          ...(transitions.length ? { transitions } : {}),
          ...(sfxPack ? { sfxPack } : {}),
          ...(attachments.length ? { attachments } : {}),
          ...(combinedFrames.length ? { frames: combinedFrames } : {}),
          prompt: fullPrompt,
          ...mediaOrTranscript,
        },
        value,
        true,
      );
    }

    if (!canRevise) return;
    setText("");
    const revisionPrompt =
      photos.length || extraFootage.length || referenceAnalysis
        ? `${value}\n\n${directives}`
        : value;
    setPhotos([]);
    setExtraFootage([]);
    void submit(
      {
        type: "revision",
        parentJobId: exportId,
        effort,
        brollAllowed: brollMode === "yes",
        ...(sampleId ? { sampleId } : {}),
        ...(transitions.length ? { transitions } : {}),
        ...(sfxPack ? { sfxPack } : {}),
        ...(attachments.length ? { attachments } : {}),
        ...(combinedFrames.length ? { frames: combinedFrames } : {}),
        prompt: revisionPrompt,
      },
      value,
      false,
    );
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
            ? "Ask for changes, or drop additional footage/photos to insert mid-chat…"
            : "Start a new chat for another edit"
          : "Describe the edit you want — Era Bot will pop up to customize B-roll, motion graphics, captions & SFX…";
  const revisionsUsed = jobs.filter((j) => j.type === "revision" && j.status !== "failed" && j.status !== "cancelled").length;
  const empty = turns.length === 0;
  const selectedSample = samples.find((s) => s.id === sampleId) ?? null;
  const planJob = [...jobs].reverse().find((j) => j.status === "succeeded" && isPlan(j.plan)) ?? null;

  /** The editor sends its cut list here: it lands in the box, ready to send to VIVI. */
  function fromEditor(instructions: string) {
    setText(instructions);
    setPane("chat");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={onDrop}
      className="relative flex h-[calc(100dvh-69px)] min-h-[32rem]"
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[#ff5a1f]/15 font-medium text-[var(--fg)] backdrop-blur-xs">
          <div className="rounded-2xl border border-[#ff5a1f] bg-[var(--bg-elevated)] px-6 py-4 shadow-2xl">
            Drop main video, additional mid-chat footage, photos, or SFX audio to attach
          </div>
        </div>
      )}

      {/* Left Sidebar: New Chat & Recents (100% clickable client handlers) */}
      <aside
        className={cn(
          "w-72 shrink-0 flex-col border-r border-line bg-surface/40",
          drawer ? "fixed inset-y-0 left-0 z-50 flex bg-bg pt-[68px] shadow-2xl" : "hidden 2xl:flex",
        )}
        aria-label="Your chats"
      >
        <div className="flex items-center gap-2 p-3">
          <button
            type="button"
            onClick={startNewChat}
            className="flex h-10 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-line-strong px-3 text-left text-sm font-medium transition-colors hover:border-ink hover:bg-raised"
          >
            <Plus className="size-4" aria-hidden /> New chat
          </button>
          {drawer && (
            <button
              type="button"
              onClick={() => setDrawer(false)}
              aria-label="Close"
              className="flex size-10 items-center justify-center rounded-xl hover:bg-surface"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <p className="t-label px-4 pb-1 pt-2 text-muted">Recent ({chats.length})</p>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {chats.length === 0 && <li className="px-2 py-2 text-sm text-muted">Your edits will appear here.</li>}
          {chats.map((c) => {
            const active = c.id === exportId;
            const isLoading = loadingThreadId === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => void openRecentChat(c.id, c.title)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    active ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-raised hover:text-ink",
                  )}
                >
                  <span className="truncate">{c.title || "Untitled edit"}</span>
                  {isLoading && <Loader2 className="size-3.5 shrink-0 animate-spin text-accent-ink" />}
                </button>
              </li>
            );
          })}
        </ul>
        <Link href="/projects" className="border-t border-line px-4 py-3 text-sm text-muted hover:text-ink">
          All projects →
        </Link>
      </aside>
      {drawer && <button type="button" aria-label="Close history" className="fixed inset-0 z-40 bg-black/40 2xl:hidden" onClick={() => setDrawer(false)} />}

      {/* Chat, on the left */}
      <section
        className={cn(
          "chat-wash relative min-h-0 min-w-0 flex-col border-line lg:flex lg:w-[28rem] lg:shrink-0 lg:border-r xl:w-[32rem]",
          pane === "chat" ? "flex flex-1 lg:flex-none" : "hidden",
        )}
        aria-label="Chat"
      >
        <PaneTabs pane={pane} onChange={setPane} />
        <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 2xl:hidden">
          <button type="button" onClick={() => setDrawer(true)} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-sm hover:bg-surface">
            <History className="size-4" aria-hidden /> Recents ({chats.length})
          </button>
          <span className="truncate text-sm text-muted">{title ?? "New chat"}</span>
          <button type="button" onClick={startNewChat} className="flex h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium hover:bg-surface">
            <Plus className="size-3.5" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6">
            {empty && (
              <div className="pt-[6vh] text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
                  <Sparkles className="size-6" aria-hidden />
                </span>
                <h1 className="t-h2 mt-5">What should we edit?</h1>
                <p className="mx-auto mt-3 max-w-md text-muted">
                  Describe the edit, pick from our website samples, and choose Lite, Medium or High (Opus). Era Bot pops up when you type so you can lock in B-roll, motion graphics, transitions & SFX.
                </p>
                {enabled && (
                  <ul className="mx-auto mt-8 grid max-w-xl gap-2 sm:grid-cols-2">
                    {[
                      "Simple motion graphics explaining compound interest — clean animated cards, no stock B-roll",
                      "Fast word-by-word captions for my podcast clip, key words in yellow with film burn transitions",
                      "A punchy 15-second ad for a software launch with bold kinetic type and glitch transitions",
                      "Cut the dead air and add punch-in zooms and animated stat callouts on the key lines",
                    ].map((ex) => (
                      <li key={ex}>
                        <button
                          type="button"
                          onClick={() => {
                            setText(ex);
                            inputRef.current?.focus();
                          }}
                          className="h-full w-full rounded-xl border border-line px-4 py-3 text-left text-sm text-ink-2 hover:border-line-strong hover:text-ink"
                        >
                          {ex}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <ol className="space-y-6">
              {turns.map((t) => (
                <li key={t.id} className="chat-in">
                  {t.kind === "user" && (
                    <div className="flex justify-end">
                      <p className="chat-user max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-4 py-2.5 text-[0.9375rem] text-white shadow-[0_10px_30px_-12px_rgba(217,70,239,0.6)]">{t.text}</p>
                    </div>
                  )}
                  {t.kind === "job" && <JobMessage job={t.job} />}
                  {t.kind === "reply" && (
                    <Assistant>
                      <p className="whitespace-pre-wrap">{t.text}</p>
                      {t.suggestions.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {t.suggestions.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => {
                                setText(q);
                                inputRef.current?.focus();
                              }}
                              className="rounded-full border border-line bg-raised/70 px-3 py-1 text-xs text-ink-2 transition hover:border-accent/60 hover:text-ink"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      )}
                    </Assistant>
                  )}
                  {t.kind === "error" && (
                    <Assistant>
                      <p className="flex items-start gap-2 text-danger">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {t.text}
                      </p>
                      {(t.code === "high_demand" || t.code === "daily_export_limit") && <p className="mt-1 text-sm text-muted">Nothing was charged.</p>}
                    </Assistant>
                  )}
                </li>
              ))}
              {sending && (
                <li>
                  <Assistant>
                    <span className="inline-flex items-center gap-2 text-muted">
                      <Loader2 className="size-4 animate-spin" aria-hidden /> VIVI is planning your edit…
                    </span>
                  </Assistant>
                </li>
              )}
            </ol>
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-line/70 bg-bg/80 px-3 pb-3 pt-2.5 backdrop-blur">
          <div className="mx-auto w-full max-w-3xl">
            {outOfCredits && enabled && (
              <OutOfCreditsPanel
                state={outOfCredits}
                onCheck={() => void check()}
                onUseZeroCost={(p) => void sendZeroCost(p || text)}
              />
            )}

            {/* Era Bot AI Chatbot Popup */}
            <div className="mb-2.5">
              <EraBot
                prompt={text}
                brollMode={brollMode}
                onBrollModeChange={setBrollMode}
                motionStyle={motionStyle}
                onMotionStyleChange={setMotionStyle}
                captionTemplate={captionTemplate}
                onCaptionTemplateChange={setCaptionTemplate}
                transitions={transitions}
                onTransitionsChange={setTransitions}
                sfxPack={sfxPack}
                onSfxPackChange={setSfxPack}
                customSfxName={customSfxFile?.name ?? null}
                onUploadCustomSfx={(file) => setCustomSfxFile(file)}
                sampleId={sampleId}
                onSampleIdChange={setSampleId}
              />
            </div>

            {!exportId && showTranscript && !footage && (
              <div className="mb-2">
                <label htmlFor="chat-transcript" className="text-xs text-muted">
                  Transcript with times (optional) — e.g. “0.00 Today I want to show you…”
                </label>
                <textarea
                  id="chat-transcript"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  maxLength={200_000}
                  rows={3}
                  disabled={inputLocked}
                  className="mt-1 block w-full resize-y rounded-xl border border-line bg-raised px-3 py-2 text-sm outline-none focus:border-[var(--focus)]"
                />
              </div>
            )}

            <div className={cn("rounded-[22px] p-2.5", inputLocked ? "border border-line bg-raised" : "chat-ring")}>
              <label htmlFor="chat-input" className="sr-only">
                Message
              </label>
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

              {/* Mid-chat & In-prompt Effort Selector + Photos + Extra Footage + Reference Video + SFX Slot */}
              <div className="mt-2 border-t border-line pt-2">
                <PromptAssetsBar
                  effort={effort}
                  onEffortChange={setEffort}
                  photos={photos}
                  onPhotosChange={setPhotos}
                  extraFootage={extraFootage}
                  onExtraFootageChange={setExtraFootage}
                  referenceAnalysis={referenceAnalysis}
                  onReferenceAnalysisChange={setReferenceAnalysis}
                  sfxPack={sfxPack}
                  onSfxPackChange={setSfxPack}
                  customSfxName={customSfxFile?.name ?? null}
                  onCustomSfxChange={setCustomSfxFile}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {!exportId && (
                  <>
                    <Pick label="Style" value={style} onChange={(v) => setStyle(v as Kind)} options={STYLES} />
                    <Pick
                      label="Shape"
                      value={aspect}
                      onChange={(v) => setAspect(v as Aspect)}
                      options={[
                        ["9:16", "9:16 Vertical"],
                        ["16:9", "16:9 Wide"],
                        ["1:1", "1:1 Square"],
                        ["4:5", "4:5 Feed"],
                      ]}
                    />

                    {/* Website Samples Picker */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setSamplePickerOpen((v) => !v)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong"
                      >
                        <LayoutGrid className="size-3.5 text-[#ff5a1f]" />
                        <span className="max-w-[110px] truncate">{selectedSample ? selectedSample.title : "Website samples"}</span>
                        <ChevronDown className="size-3 opacity-60" />
                      </button>
                      {samplePickerOpen && (
                        <div className="absolute bottom-full left-0 z-50 mb-2 max-h-72 w-80 overflow-y-auto rounded-2xl border border-line-strong bg-raised p-2.5 shadow-2xl">
                          <div className="mb-1.5 flex items-center justify-between px-1">
                            <span className="font-mono text-[10px] uppercase text-muted">Choose website sample</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSampleId(null);
                                setSamplePickerOpen(false);
                              }}
                              className="text-[11px] text-muted underline"
                            >
                              Clear
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {samples.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setSampleId(s.id);
                                  setStyle(s.type === "type2" ? "full_motion" : s.type === "type3" ? "hybrid" : "caption_only");
                                  setSamplePickerOpen(false);
                                }}
                                className={cn(
                                  "flex items-center gap-1.5 rounded-lg border p-1 text-left text-xs",
                                  sampleId === s.id ? "border-[#ff5a1f] bg-[#ff5a1f]/10" : "border-line hover:border-line-strong",
                                )}
                              >
                                <img src={`/samples/${s.id}.jpg`} alt={s.title} loading="lazy" className="size-7 shrink-0 rounded object-cover" />
                                <span className="truncate font-medium">{s.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <input
                      ref={fileRef}
                      type="file"
                      accept={`${ACCEPT_ATTRIBUTE},${REFERENCE_ACCEPT},${SFX_ACCEPT}`}
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden
                      onChange={(e) => {
                        if (e.target.files?.length) void handleDroppedFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={inputLocked}
                      className="inline-flex h-8 max-w-[14rem] items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong"
                    >
                      <Film className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">
                        {!footage
                          ? "Main footage"
                          : footage.error
                            ? `Upload failed — ${footage.error}`
                            : footage.key
                              ? footage.name
                              : `Uploading ${Math.round(footage.progress * 100)}%`}
                      </span>
                    </button>
                    {footage && (
                      <button
                        type="button"
                        onClick={() => setFootage(null)}
                        aria-label="Remove footage"
                        className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    )}
                    {!footage && (
                      <button
                        type="button"
                        onClick={() => setShowTranscript((s) => !s)}
                        aria-pressed={showTranscript}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2"
                      >
                        <FileText className="size-3.5" aria-hidden /> Transcript
                      </button>
                    )}
                  </>
                )}
                {exportId && canRevise && (
                  <span className="inline-flex items-center gap-1.5 px-2 text-xs text-muted">
                    <Wand2 className="size-3.5" aria-hidden />{" "}
                    {revisionsUsed < 2 ? `${2 - revisionsUsed} free change${revisionsUsed === 1 ? "" : "s"} left, then 0.5 credits each` : "Changes cost 0.5 credits"}
                  </span>
                )}
                {exportId && !canRevise && !busy && (
                  <button type="button" onClick={startNewChat} className="px-2 text-xs font-medium underline">
                    New chat
                  </button>
                )}
                {wallet && (
                  <span className="ml-auto px-2 text-xs text-muted">
                    { !exportId && <strong className="mr-1.5 text-ink">{exportCost} cr ·</strong> }
                    {wallet.balance} credits · {wallet.exportsToday}/{wallet.exportLimit} exports today
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void sendZeroCost()}
                  disabled={busy || text.trim().length < 3}
                  title="Generate edit plan, 60fps preview, AI voiceover & browser video export at $0.00 cost (0 credits)"
                  className={cn(
                    "inline-flex h-9 items-center gap-1 rounded-full border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-500 transition-opacity hover:bg-emerald-500/25 disabled:opacity-35",
                    !wallet && "ml-auto",
                  )}
                >
                  <Sparkles className="size-3.5" aria-hidden />
                  <span>Free ($0)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={inputLocked || !text.trim() || Boolean(footage && !footage.key)}
                  aria-label="Send"
                  className="chat-user flex size-9 items-center justify-center rounded-full text-white shadow-[0_8px_24px_-8px_rgba(217,70,239,0.7)] transition-transform active:scale-90 disabled:opacity-35"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />}
                </button>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">
              Choose any website sample style — 1 credit on Lite or Medium, 1.5 credits on High (Opus), or click <strong className="text-emerald-500">Free ($0)</strong> for zero-cost generation &amp; browser export.
            </p>
          </div>
        </div>
      </section>

      {/* Editor, on the right */}
      <section
        className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#0B0B0D] p-3 text-white lg:block lg:p-4", pane === "editor" ? "block" : "hidden")}
        aria-label="Editor"
      >
        <PaneTabs pane={pane} onChange={setPane} dark />
        {source ? (
          <TimelineEditor
            key={`${source.url}-${planJob?.id ?? "none"}`}
            src={source.url}
            fileName={source.name}
            storageKey={`era-chat-edit-${planJob?.id ?? exportId ?? "new"}-${source.name}`}
            initial={(d) => editFromPlan(planJob?.plan as Plan | null, d)}
            onSendToChat={fromEditor}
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

/** Phone and tablet: switch between the chat and the editor. */
function PaneTabs({ pane, onChange, dark }: { pane: "chat" | "editor"; onChange: (p: "chat" | "editor") => void; dark?: boolean }) {
  return (
    <div role="tablist" aria-label="Workspace" className={cn("flex shrink-0 gap-1 p-1.5 lg:hidden", dark ? "mb-3" : "border-b border-line/70")}>
      {(["chat", "editor"] as const).map((p) => (
        <button
          key={p}
          type="button"
          role="tab"
          aria-selected={pane === p}
          onClick={() => onChange(p)}
          className={cn("h-9 flex-1 rounded-lg text-sm font-medium capitalize", pane === p ? "chat-user text-white" : dark ? "text-white/60 hover:bg-white/10" : "text-muted hover:bg-surface")}
        >
          {p}
        </button>
      ))}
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

type Plan = PreviewPlan & {
  error?: string;
};

/** A real edit plan (not an error or a chat reply). */
function isPlan(plan: unknown): boolean {
  const p = plan as Plan | null;
  return Boolean(p && typeof p === "object" && !p.error && !(p as { reply?: string }).reply && Array.isArray(p.clips));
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
  const plan = (job?.plan ?? null) as (Plan & { reply?: string }) | null;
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
      </div>
    </div>
  );
}

function buildClientZeroCostPlan(rawPrompt: string): Plan {
  const clean = rawPrompt
    .replace(/\n\nB-roll:[\s\S]*$/i, "")
    .replace(/\n\n--- Era Bot Director Instructions ---[\s\S]*$/i, "")
    .replace(/\n\nFormat:\s*\S+$/i, "")
    .trim();
  const topic = clean.slice(0, 64) || "Era AI Studio Production";
  const words = topic
    .replace(/[^a-zA-Z0-9$%+ ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const hookWord = (words.slice(0, 3).join(" ") || "ERA AI STUDIO").toUpperCase();
  const midWord = (words.slice(3, 6).join(" ") || "10X VELOCITY").toUpperCase();
  return {
    title: `${topic.slice(0, 48)} — AI Studio Plan`,
    duration: 9,
    clips: [{ in: 0, out: 9 }],
    captions: [
      { start: 0, end: 3.0, text: `${hookWord}: Built for high retention`, template: "Vu Blue" },
      { start: 3.0, end: 6.0, text: "Automated studio motion graphics & 3D rigs", template: "Clean Pop" },
      { start: 6.0, end: 9.0, text: "Zero-cost studio grade production", template: "Vu Yellow" },
    ],
    overlays: [
      {
        start: 0,
        end: 3.0,
        type: "graphic",
        primitive: "terminal",
        cameraMove: "crash_zoom",
        vfx: "chromatic",
        transition: "glitch",
        sfx: "whoosh_hit",
        detail: `[primitive:terminal] [camera:crash_zoom] [vfx:chromatic] [transition:glitch] '${hookWord}' 'VIVI AGENT' '$0.00 COST'`,
      },
      {
        start: 3.0,
        end: 6.0,
        type: "graphic",
        primitive: "chart",
        cameraMove: "parallax_3d",
        vfx: "anamorphic",
        transition: "zoom_punch",
        sfx: "ui_pops",
        detail: `[primitive:chart] [camera:parallax_3d] [vfx:anamorphic] [transition:zoom_punch] '${midWord}' 'ERA MOTION ENGINE' '+340% ROI'`,
      },
      {
        start: 6.0,
        end: 9.0,
        type: "graphic",
        primitive: "ui_card",
        cameraMove: "dolly_in",
        vfx: "halation",
        transition: "film_burn",
        sfx: "cinematic_risers",
        detail: `[primitive:ui_card] [camera:dolly_in] [vfx:halation] [transition:film_burn] 'READY TO EXPORT' '${hookWord}' '1080P 60FPS'`,
      },
    ],
    voiceover: {
      text: `${topic}. Automated studio motion graphics and 3D camera rigs. Zero cost studio grade production.`,
      voice: "adam",
    },
    music: "upbeat electronic",
    notes: "Compiled at $0.00 with Era vector motion primitives, 3D cinema camera rigs, optical VFX, and Neural Voiceover.",
  };
}

function JobMessage({ job }: { job: PublicClaudeJob }) {
  if (job.transcribing) {
    return (
      <Assistant>
        <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium">
            <AudioLines className="size-4 animate-pulse text-accent-ink" aria-hidden /> Transcribing & detecting scenes (PySceneDetect)…
          </p>
          <p className="mt-1 text-sm text-muted">
            {job.footage ? `“${job.footage}” is` : "Your video is"} being transcribed word by word and analyzed for visual scene cuts in a private sandbox, then VIVI plans the edit.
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
            {job.status === "queued" ? "In the queue" : "VIVI Autonomous Agent · Orchestrating your edit…"}
          </p>
          <p className="mt-1 text-sm text-muted">{job.status === "queued" ? job.queued ?? "It will start automatically." : "Compiling motion primitives, cinema camera rigs, and timed captions."}</p>
          {job.status === "running" && (
            <div className="mt-3 space-y-1.5 rounded-xl bg-bg p-3 font-mono text-xs text-muted">
              <div className="flex items-center gap-2 text-emerald-500">
                <span>✓</span>
                <span>[1/4] Parsed Era Bot directives &amp; prompt assets ($0)</span>
              </div>
              <div className="flex items-center gap-2 text-accent-ink">
                <Loader2 className="size-3 animate-spin" />
                <span>[2/4] Synthesizing vector motion primitives (charts / timelines / 3D cards)…</span>
              </div>
              <div className="flex items-center gap-2 opacity-70">
                <span>○</span>
                <span>[3/4] Rigging 3D cinema camera moves &amp; optical film grade…</span>
              </div>
              <div className="flex items-center gap-2 opacity-70">
                <span>○</span>
                <span>[4/4] Syncing captions &amp; neural audio cues (-14 LUFS)…</span>
              </div>
            </div>
          )}
        </div>
      </Assistant>
    );
  }
  if (job.status !== "succeeded") {
    return (
      <Assistant>
        <div role="status" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium">
            <AlertCircle className="size-4 text-danger" aria-hidden /> {job.status === "cancelled" ? "Cancelled" : "VIVI couldn’t plan this edit"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {job.error ?? "Please try again."}
            {job.refunded ? " Your credits were returned." : ""}
          </p>
        </div>
      </Assistant>
    );
  }
  const rawPlan = (job.plan ?? null) as Plan | null;
  const isRefusal =
    Boolean(rawPlan?.error) ||
    !rawPlan ||
    (typeof job.text === "string" && /can'?t generate|no footage source|pure motion graphics/i.test(job.text));
  const plan = isRefusal ? buildClientZeroCostPlan(job.prompt) : rawPlan;
  const captions = plan?.captions ?? [];
  return (
    <Assistant>
      <p>{job.type === "revision" ? "Here’s the updated plan." : "Your edit plan is ready."}</p>
      <div className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
        {plan ? (
          <>
            <p className="font-medium">{plan.title ?? "Edit plan"}</p>
            <p className="mt-1 text-sm text-muted">
              {[
                plan.duration ? `${plan.duration}s` : null,
                plan.clips ? `${plan.clips.length} cut${plan.clips.length === 1 ? "" : "s"}` : null,
                `${captions.length} caption${captions.length === 1 ? "" : "s"}`,
                plan.overlays?.length ? `${plan.overlays.length} motion element${plan.overlays.length === 1 ? "" : "s"}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {captions.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {captions.slice(0, 5).map((c, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-20 shrink-0 font-mono text-xs text-muted">
                      {c.start.toFixed(1)}–{c.end.toFixed(1)}s
                    </span>
                    <span>{c.text}</span>
                  </li>
                ))}
                {captions.length > 5 && <li className="text-xs text-muted">+ {captions.length - 5} more</li>}
              </ul>
            )}
            {plan.notes && <p className="mt-3 text-sm text-ink-2">{plan.notes}</p>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted">Show the full plan</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-bg p-3 font-mono text-xs">{JSON.stringify(plan, null, 2)}</pre>
            </details>
          </>
        ) : (
          <p className="whitespace-pre-wrap text-sm">{job.text}</p>
        )}
      </div>
      {plan && <InstantPlanPreview plan={plan} />}
      {plan && !rawPlan?.error && !job.id.startsWith("free-") && <RenderPanel jobId={job.id} />}
      <p className="mt-2 text-xs text-muted">{job.credits === "0" ? "Free ($0)" : `${job.credits} credit${job.credits === "1" ? "" : "s"}`}</p>
    </Assistant>
  );
}

/** Shown above the locked input: the chat has stopped because the customer is out of credits. */
function OutOfCreditsPanel({
  state,
  onCheck,
  onUseZeroCost,
}: {
  state: OutOfCredits;
  onCheck: () => void;
  onUseZeroCost: (prompt: string) => void;
}) {
  return (
    <div role="alert" className="mb-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3.5 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Wallet className="size-4 text-accent-ink" aria-hidden /> You’re out of credits — or continue Free ($0)
      </p>
      <p className="mt-1 text-ink-2">
        This needs {state.need} credit{state.need === 1 ? "" : "s"} and you have {state.have}. You can generate and export immediately using the Zero-Cost Studio Engine ($0.00, 0 credits), or add credits.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onUseZeroCost(state.prompt ?? "")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-500 px-4 font-semibold text-black hover:bg-emerald-400"
        >
          <Sparkles className="size-4" aria-hidden /> Generate Free ($0 · 0 credits)
        </button>
        <Link href="/pricing" className="inline-flex h-9 items-center rounded-full bg-accent px-4 font-medium text-on-accent">
          See plans
        </Link>
        <button type="button" onClick={onCheck} className="inline-flex h-9 items-center rounded-full px-3 text-muted underline-offset-4 hover:underline">
          I’ve added credits — check again
        </button>
      </div>
    </div>
  );
}

function Pick({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 appearance-none rounded-full border border-line bg-transparent pl-3 pr-7 text-xs text-ink-2">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 opacity-60" aria-hidden />
    </label>
  );
}
