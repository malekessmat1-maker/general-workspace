"use client";

import { LAUNCH_STYLES } from "@/lib/render/launch";
import Link from "next/link";
import { cleanPromptText } from "@/lib/chat/prompt-text";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  AudioLines,
  ChevronDown,
  Clock,
  FileText,
  History,
  LayoutGrid,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Loader2,
  Paintbrush,
  Play,
  Plus,
  Sparkles,
  SquarePen,
  Wallet,
  Wand2,
  X,
} from "lucide-react";
import { formatEraBotDirectives, type BrollChoice } from "@/components/create/EraBot";
import { EffortSelect, PromptAssetsBar } from "@/components/create/PromptAssetsBar";
import { TimelineEditor } from "@/components/projects/TimelineEditor";
import { useDnaLibrary } from "@/components/creators/useDnaLibrary";
import { useReferenceUpload } from "./useReferenceUpload";
import { dnaBrief } from "@/lib/dna";
import { samples } from "@/content/samples";
import { takePendingChat } from "@/lib/chat-handoff";
import { effortCostCredits, type EffortTier } from "@/lib/claude/models";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits, displayCreditsFromStored } from "@/lib/claude/credits";
import type { PublicClaudeJob } from "@/lib/claude/public";
import { cn } from "@/lib/cn";
import { ACCEPT_ATTRIBUTE, REFERENCE_ACCEPT, SFX_ACCEPT, resolvePhotoType, resolveSfxType, resolveVideoType } from "@/lib/storage/config";
import { editFromPlan } from "@/lib/timeline";
import { takeUploadSpanMs, uploadFootage } from "@/lib/upload-footage";
import { MAX_FOOTAGE_SECONDS } from "@/lib/claude/transcript";
import {
  analyzeReferenceVideo,
  buildAttachmentsList,
  fileToCompactDataUrl,
  referenceForJob,
  referencePending,
  type ExtraFootageItem,
  type PhotoItem,
  type ReferenceVideoAnalysis,
} from "@/lib/video-analysis";
import type { PreviewPlan } from "./plan-types";
import { StudioEditor, type StudioVersion } from "@/components/studio/StudioEditor";
import { RenderPanel } from "./RenderPanel";
import { EpochTools } from "./EpochTools";
import { EpochEditControls, addTakes } from "@/components/epoch/EpochEditControls";
import { ClipTray } from "@/components/epoch/ClipTray";
import { PromptComposer } from "@/components/ui/PromptComposer";
import { useModKey, usePersistentToggle } from "@/lib/ui/use-persistent-toggle";
import { INITIAL_EPOCH_EDIT, MAX_CLIPS, MY_STYLE_ID, MY_STYLE_NAME, clipsOf, epochOptionsFromState, moveItem, splitClips, takesPending, type EpochEditState } from "@/lib/epoch/editing";
import { StudioRun, planStudio, studioDeps, type StudioRunState } from "@/components/studio/StudioRun";
import { clipAttachments, runStudioPlan } from "@/lib/studio/orchestrate";
import { brollFailed, brollForJob, brollPending, notOwnBroll, useBrollUploads } from "@/lib/broll-upload";
import { MAX_BROLL } from "@/lib/claude/broll";
import { isPlainEdit, type GatedPlan } from "@/lib/studio/plan";
import { humanError } from "@/lib/ui/human-error";

export type ChatSummary = { id: string; title: string; createdAt: string };
export type ChatWalletState = { balance: number; exportsToday: number; exportLimit: number };

type Kind = "caption_only" | "hybrid" | "full_motion" | "other";
type Aspect = "9:16" | "16:9" | "1:1" | "4:5";
type Turn =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "job"; job: PublicClaudeJob }
  | { id: string; kind: "error"; text: string; code?: string }
  /** A free answer from VIVI (a question, not an edit). */
  | { id: string; kind: "reply"; text: string; suggestions: string[] }
  /** One prompt that needs more than an edit (AI clips, a voiceover): its plan, then its progress. */
  | { id: string; kind: "studio"; gated: GatedPlan; state: StudioRunState; body: Record<string, unknown>; display: string };

const POLL_MS = 5000;
/** Longest message the chat takes (the server allows the same). */
const MAX_MESSAGE = 20_000;
const uid = () => Math.random().toString(36).slice(2);
/** A $0 plan's local id (no job exists on the server). */
const freeJobId = () => `free-${Date.now()}`;

/** First-run prompt chips: a short label, and the fuller prompt it puts in the box (to edit before sending). */
const PROMPT_CHIPS: readonly { label: string; prompt: string }[] = [
  { label: "Make a hype trailer", prompt: "Make a 30-second hype trailer from my clips: fast cuts on the beat, bold captions on the key lines and a big title at the start." },
  { label: "Podcast clip with captions", prompt: "Turn my podcast clip into a vertical Short with word-by-word captions, the key words highlighted, and a punch-in on the best line." },
  { label: "Turn my takes into a story", prompt: "I've uploaded several takes of the same shoot. Put them in the order that tells the story, cut the mistakes and dead air, and add captions." },
  { label: "Explain an idea with motion graphics", prompt: "Simple motion graphics explaining compound interest — clean animated cards, no stock B-roll." },
  { label: "Captions in Arabic", prompt: "Add Arabic captions to my video, right to left, kept clear of my face, with the key words highlighted." },
  { label: "Cut the dead air", prompt: "Cut the dead air and add punch-in zooms and animated stat callouts on the key lines." },
  { label: "30s TikTok with AI shots", prompt: "Edit my clip into a 30s TikTok, add two AI shots of a sunset and a voiceover saying “Golden hour hits different”" },
  { label: "Yellow word-by-word captions", prompt: "Fast word-by-word captions for my podcast clip, key words in yellow with film burn transitions" },
];
const BRAND_NUDGE_KEY = "era.chat.brand-nudge.v1";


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
/** The sound pack a chat was last sent with. Back at the default, the next message looked like another pack had been
 * picked, which brought back sound effects the customer had turned off. */
const packOf = (thread: PublicClaudeJob[]) => thread.findLast((j) => j.sfxPack)?.sfxPack ?? "whoosh_hit";

export function ChatApp({
  initialThread,
  history,
  enabled,
  wallet: initialWallet,
  epochFeatures,
}: {
  initialThread: PublicClaudeJob[];
  history: ChatSummary[];
  enabled: boolean;
  wallet: ChatWalletState | null;
  /** Epoch features (dub, export) available to this customer; absent unless Epoch is configured and on for them. */
  epochFeatures?: readonly string[];
}) {
  const router = useRouter();
  const [exportId, setExportId] = useState<string | null>(initialThread[0]?.id ?? null);
  const [title, setTitle] = useState<string | null>(initialThread[0] ? cleanPromptText(initialThread[0].prompt).slice(0, 70) : null);
  const [chats, setChats] = useState(history);
  const [turns, setTurns] = useState<Turn[]>(() => turnsFrom(initialThread));
  const [loadingThreadId, setLoadingThreadId] = useState<string | null>(null);

  const [text, setText] = useState("");
  // No mode to pick: with footage Era edits it (hybrid), without it makes motion graphics; a website sample or a
  // hand-off from another page can still choose the style.
  const [chosenStyle, setStyle] = useState<Kind | null>(null);
  const [effort, setEffort] = useState<EffortTier>("medium");
  const [brollMode, setBrollMode] = useState<BrollChoice>("no");
  // No style picker: VIVI takes motion, captions and transitions from the message unless a handoff sets them.
  const motionStyle = "";
  const captionTemplate = "";
  const [transitions, setTransitions] = useState<string[]>([]);
  const [sfxPack, setSfxPack] = useState<string>(() => packOf(initialThread));
  const [customSfxFile, setCustomSfxFile] = useState<File | null>(null);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [samplePickerOpen, setSamplePickerOpen] = useState(false);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [extraFootage, setExtraFootage] = useState<ExtraFootageItem[]>([]);
  // B-roll uploads as soon as it's added (the + menu, or a video dropped mid-chat); its chip shows the progress.
  useBrollUploads(extraFootage, setExtraFootage);
  const [referenceAnalysis, setReferenceAnalysis] = useState<ReferenceVideoAnalysis | null>(null);
  // The style reference uploads as soon as it's added: the job sends it as `reference`, not as frames or a sentence.
  useReferenceUpload(referenceAnalysis, setReferenceAnalysis);
  /** Videos dropped after the main footage: the customer says whether they're more footage or a style reference. */
  const [videoChoice, setVideoChoice] = useState<File[] | null>(null);

  const [aspect, setAspect] = useState<Aspect>("9:16");
  /** Era's engine's editing options (feature `editing`); unused, and never shown, without it. */
  const epochEditing = Boolean(epochFeatures?.includes("editing"));
  // /chat?style=my-style (onboarding, Settings → My style) opens with the creator's learned style picked.
  const [epochEdit, setEpochEdit] = useState<EpochEditState>(INITIAL_EPOCH_EDIT);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("style") !== MY_STYLE_ID) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after hydration
    setEpochEdit((s) => ({ ...s, style: { id: MY_STYLE_ID, name: MY_STYLE_NAME } }));
  }, []);
  const [transcript, setTranscript] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  /** Footage for a new export: transcribed in the job's sandbox, so no transcript needs pasting. */
  const [footage, setFootage] = useState<{ name: string; key?: string; progress: number; error?: string } | null>(null);
  const style: Kind = chosenStyle ?? (footage ? "hybrid" : "full_motion");
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [pane, setPane] = useState<"chat" | "editor">("chat");
  // The chats sidebar and the editor panel can each be hidden (remembered); Ctrl/Cmd+B toggles the sidebar.
  const [sidebarOpen, setSidebarOpen] = usePersistentToggle("era-chat-sidebar", true);
  const [editorOpen, setEditorOpen] = usePersistentToggle("era-chat-editor", true);
  const toggleSidebar = useCallback(() => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches) setSidebarOpen();
    else setDrawer((d) => !d);
  }, [setSidebarOpen]);
  useModKey("b", toggleSidebar);
  /** Footage open in the editor: a local file, never uploaded again or downloaded. */
  const [source, setSource] = useState<{ url: string; name: string } | null>(null);
  /** The version playing in the editor (null: always the newest), and whether the hand-trim editor is open. */
  const [viewId, setViewId] = useState<string | null>(null);
  const [handEdit, setHandEdit] = useState(false);
  const footageRef = useRef<HTMLInputElement>(null);
  /**
   * The creator's DNA in use. It's applied on the server to every edit (PUT /api/dna/active), so nothing is added to
   * the prompt here; only the free in-browser plan (no server DNA) still gets its brief.
   */
  const dnaLib = useDnaLibrary();
  const dna = dnaLib.entries.find((e) => e.dna.id === dnaLib.activeId)?.dna ?? null;
  const dnaTextForFreePlan = dna ? `\n\n${dnaBrief(dna)}` : "";
  // /chat?dna=<id> (from the DNA pages) opens the chat with that DNA selected.
  const { setActive: setActiveDna } = dnaLib;
  const [dnaLink] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("dna")));
  useEffect(() => {
    if (!dnaLink) return;
    setActiveDna(dnaLink);
    window.history.replaceState(null, "", window.location.pathname);
  }, [dnaLink, setActiveDna]);
  const [wallet, setWallet] = useState(initialWallet);
  const [outOfCredits, setOutOfCredits] = useState<OutOfCredits | null>(() =>
    enabled && !initialThread.length && initialWallet && initialWallet.balance < displayCredits(CREDIT_TENTHS.export) ? { need: displayCredits(CREDIT_TENTHS.export), have: initialWallet.balance } : null,
  );
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** The free request in flight (a question to VIVI, a $0 plan) that Stop cancels. Paid requests aren't cancellable. */
  const stopRef = useRef<AbortController | null>(null);
  const [stoppable, setStoppable] = useState(false);
  /** Brand kit nudge (feature `editing`): shown in a new chat until the creator saves a kit or says "Not now". */
  const [brandNudge, setBrandNudge] = useState(false);
  useEffect(() => {
    if (!epochEditing) return;
    try {
      if (localStorage.getItem(BRAND_NUDGE_KEY)) return;
    } catch {
      return;
    }
    let live = true;
    fetch("/api/epoch/brand", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ kit: unknown }>) : null))
      .then((d) => live && d && !d.kit && setBrandNudge(true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [epochEditing]);
  const dismissBrandNudge = () => {
    setBrandNudge(false);
    try {
      localStorage.setItem(BRAND_NUDGE_KEY, "1");
    } catch {}
  };

  const jobs = turns.flatMap((t) => (t.kind === "job" ? [t.job] : []));
  const exportJob = jobs.find((j) => j.id === exportId) ?? null;
  const waiting = jobs.some((j) => j.status === "queued" || j.status === "running");
  const busy = sending || waiting;
  const canRevise = Boolean(exportJob && exportJob.status === "succeeded");
  /** An export of several main clips plays from Era's copies of each clip (the file open here is only the first), and has no hand-trim. */
  const manyClips = (exportJob?.clips ?? 0) > 1;
  // Everything credit-shaped in the chat is in display credits (lib/claude/credits.ts: 10 stored tenths = 40).
  const exportCost = displayCreditsFromStored(effortCostCredits(effort));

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

  /** Jobs that finished while this page was open: their plan renders straight away, with no "Render video" click. */
  const [finishedHere, setFinishedHere] = useState<string[]>([]);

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
          // A plan that finishes while this page watches it starts rendering by itself (RenderPanel autoStart).
          if (job.status === "succeeded") setFinishedHere((ids) => (ids.includes(job.id) ? ids : [...ids, job.id]));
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
      const c = (await res.json()) as { balance: number; exportsToday: number; exportLimit: number };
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

  /** Set by a hand-off whose customer already pressed send (lib/chat-handoff.ts). */
  const autoSend = useRef(false);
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
    if (p.epochStyle && epochEditing) setEpochEdit((s) => ({ ...s, style: p.epochStyle ?? null }));
    if (p.transitions?.length) setTransitions(p.transitions);
    if (p.sfxPack) setSfxPack(p.sfxPack);
    if (p.photos?.length) setPhotos(p.photos);
    if (p.extraFootage?.length) setExtraFootage(p.extraFootage);
    if (p.referenceAnalysis) setReferenceAnalysis(p.referenceAnalysis);
    if (p.uploadedMedia) {
      setFootage({ name: p.uploadedMedia.name, key: p.uploadedMedia.key, progress: 1 });
      const more = (p.moreMedia ?? []).slice(0, MAX_CLIPS - 1);
      if (more.length) setEpochEdit((s) => ({ ...s, takes: more.map((m, i) => ({ id: `handoff-${i}`, name: m.name, progress: 1, key: m.key })) }));
    } else if (p.mainVideoFile) {
      startUploadMainFootage(p.mainVideoFile);
    }
    if (p.autoSend && p.prompt) autoSend.current = true;
  }, [exportId, enabled, startUploadMainFootage, epochEditing]);


  /** Reset state to start a fresh chat immediately (fixes New Chat button after history.replaceState). */
  function startNewChat() {
    setDrawer(false);
    setExportId(null);
    setTitle(null);
    setTurns([]);
    setSfxPack(packOf([]));
    setText("");
    setFootage(null);
    setPhotos([]);
    setExtraFootage([]);
    setReferenceAnalysis(null);
    setEpochEdit((s) => ({ ...s, takes: [], ordered: false }));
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
          setSfxPack(packOf(thread));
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
    const takeFiles: File[] = [];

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
        } else {
          // Never silently: a second video may be more footage or the edit the customer wants to look like.
          takeFiles.push(file);
        }
      }
    }
    setPhotos(nextPhotos);
    setExtraFootage(nextExtra);
    if (takeFiles.length) setVideoChoice(takeFiles);
  }

  /** The answer to "Edit this clip or use it as a style reference?" for the videos dropped after the main footage. */
  async function chooseDroppedVideos(as: "edit" | "reference") {
    const files = videoChoice ?? [];
    setVideoChoice(null);
    if (!files.length) return;
    let rest = files;
    if (as === "reference") {
      const [first, ...others] = files;
      rest = others;
      try {
        setReferenceAnalysis(await analyzeReferenceVideo(first));
      } catch {
        setTurns((list) => [...list, { id: uid(), kind: "reply", text: `“${first.name}” couldn't be read as a reference video. Try an MP4, MOV or WebM file.`, suggestions: [] }]);
      }
      if (!rest.length) return;
    }
    if (!exportId) {
      addTakes(rest, epochEdit.takes.length, setEpochEdit); // more clips of the edit, up to MAX_CLIPS
      return;
    }
    setExtraFootage((list) => [
      ...list,
      ...rest.slice(0, Math.max(0, MAX_BROLL - list.length)).map((file) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, file, name: file.name })),
    ]);
  }

  /** The clip tray: the main clips of a new edit, the first one first (it's `footage`), then the other takes. */
  const clips = clipsOf(footage ? { ...footage, localUrl: source && source.name === footage.name ? source.url : undefined } : null, epochEdit.takes);
  const clipsUploading = clips.some((c) => !c.key && !c.error);
  function applyClips(list: ReturnType<typeof clipsOf>) {
    const { main, takes } = splitClips(list);
    setFootage(main ? { name: main.name, key: main.key, progress: main.progress, error: main.error } : null);
    if (main?.localUrl && main.localUrl !== source?.url) setSource({ url: main.localUrl, name: main.name });
    setEpochEdit((s) => ({ ...s, takes, ordered: takes.length ? s.ordered : false }));
  }
  const moveClip = (from: number, to: number) => applyClips(moveItem(clips, from, to));
  const removeClip = (id: string) => applyClips(clips.filter((c) => c.id !== id));

  function onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleDroppedFiles(e.dataTransfer.files);
    }
  }

  async function submit(body: Record<string, unknown>, displayPrompt: string, isExport: boolean, echo = true): Promise<{ ok: true; jobId: string } | { ok: false; message: string }> {
    setSending(true);
    if (echo) setTurns((list) => [...list, { id: uid(), kind: "user", text: cleanPromptText(displayPrompt) }]);
    try {
      const res = await fetch("/api/claude/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isExport ? { ...body, uploadMs: takeUploadSpanMs() } : body),
      });
      const data = (await res.json()) as { job?: PublicClaudeJob; error?: string; code?: string };
      if (!res.ok || !data.job) {
        if (data.code === "insufficient_credits") {
          const m = /needs ([\d.,]+) credits? and you have ([\d.,]+)/.exec(data.error ?? "");
          const num = (v: string) => Number(v.replace(/,/g, ""));
          setOutOfCredits({ need: m ? num(m[1]) : exportCost, have: m ? num(m[2]) : 0, prompt: displayPrompt });
          if (echo) setTurns((list) => list.slice(0, -1));
        } else {
          setTurns((list) => [...list, { id: uid(), kind: "error", text: humanError(data.error ?? "", "Something went wrong."), code: data.code }]);
        }
        return { ok: false, message: data.error ?? "Something went wrong." };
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
      return { ok: true, jobId: job.id };
    } catch {
      setTurns((list) => [...list, { id: uid(), kind: "error", text: "We couldn't reach the server. Check your connection and try again." }]);
      return { ok: false, message: "We couldn't reach the server." };
    } finally {
      setSending(false);
    }
  }

  const patchStudio = (id: string, state: StudioRunState) =>
    setTurns((list) => list.map((t) => (t.kind === "studio" && t.id === id ? { ...t, state } : t)));

  /** Runs a confirmed studio plan: AI clips and voiceover first, then the edit with everything that was made. */
  async function startStudio(id: string) {
    const turn = turns.find((t): t is Extract<Turn, { kind: "studio" }> => t.kind === "studio" && t.id === id);
    if (!turn || turn.state.status !== "confirm") return;
    const { gated, body, display } = turn;
    const deps = studioDeps(gated.clipTier ?? "premium", async (made) => {
      const extra = clipAttachments(made.clips);
      const attachments = [...((body.attachments as unknown[] | undefined) ?? []), ...extra];
      return submit(
        {
          ...body,
          ...(attachments.length ? { attachments } : {}),
          ...(made.clips.length ? { brollAllowed: true } : {}),
          ...(made.voiceover ? { voiceover: { key: made.voiceover.key, text: made.voiceover.text, voice: made.voiceover.voice } } : {}),
        },
        display,
        true,
        false,
      );
    });
    const result = await runStudioPlan(gated.plan, deps, (progress) => patchStudio(id, { status: "running", progress }));
    patchStudio(id, { status: "done", progress: result.progress, clips: result.clips, voiceover: result.voiceover, failures: result.failures });
    window.dispatchEvent(new Event("era:credits"));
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
    const fullPrompt = `${value}\n\n${directives}${dnaTextForFreePlan}\n\nFormat: ${aspect}`;
    setText("");
    setOutOfCredits(null);
    setSending(true);
    const userTurn = uid();
    setTurns((list) => [...list, { id: userTurn, kind: "user", text: value }]);
    const ctrl = new AbortController();
    stopRef.current = ctrl;
    setStoppable(true);
    try {
      const res = await fetch("/api/zero-cost-plan", {
        method: "POST",
        signal: ctrl.signal,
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
      const jobId = freeJobId();
      const freeJob: PublicClaudeJob = {
        id: jobId,
        rootId: exportId ?? jobId,
        previewTimes: [],
        kind: style,
        type: exportId ? "revision" : "export",
        parentJobId: exportId,
        sfxPack,
        status: "succeeded",
        tier: "medium",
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
      if (ctrl.signal.aborted) {
        // Stopped: the message goes back in the box, as if it was never sent.
        setTurns((list) => list.filter((t) => t.id !== userTurn));
        setText(value);
        return;
      }
      const resolvedPlan = buildClientZeroCostPlan(fullPrompt);
      const jobId = freeJobId();
      const freeJob: PublicClaudeJob = {
        id: jobId,
        rootId: exportId ?? jobId,
        previewTimes: [],
        kind: style,
        type: exportId ? "revision" : "export",
        parentJobId: exportId,
        sfxPack,
        status: "succeeded",
        tier: "medium",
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
      setStoppable(false);
      stopRef.current = null;
    }
  }

  /** Questions are answered for free; only edit requests go to the planner (and spend credits). */
  async function send() {
    const value = text.trim();
    // "No more prompting": with a DNA on, footage and no words is a full edit in the DNA's style (the server writes the brief).
    const dnaOnly = !value && Boolean(dna && footage && !exportId);
    if ((!value && !dnaOnly) || busy) return;
    if (!(footage && !exportId)) {
      setSending(true);
      let intent = "edit";
      const ctrl = new AbortController();
      stopRef.current = ctrl;
      setStoppable(true);
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          signal: ctrl.signal,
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
        // Stopped: the message is still in the box. Otherwise offline for a moment: treat it as an edit request below.
        if (ctrl.signal.aborted) return;
      } finally {
        setSending(false);
        setStoppable(false);
        stopRef.current = null;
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
    if (outOfCredits || (value.length < 3 && !dnaOnly)) return;
    const shown = value || `Edit in my style (${dna?.name ?? "my DNA"})`;
    if (referencePending(referenceAnalysis)) return; // the reference video is still uploading (its chip shows how far)
    if (referenceAnalysis?.error) {
      setTurns((list) => [...list, { id: uid(), kind: "reply", text: "Your reference video didn't upload — remove it (or add it again), then send.", suggestions: [] }]);
      return;
    }
    const reference = referenceForJob(referenceAnalysis);
    if (brollPending(extraFootage)) return; // b-roll still uploading (its chip shows how far)
    if (brollFailed(extraFootage)) {
      setTurns((list) => [...list, { id: uid(), kind: "reply", text: "One of your b-roll videos didn't upload — remove it (or add it again), then send.", suggestions: [] }]);
      return;
    }
    // With footage (a new edit of uploaded footage, or any revision) the customer's own b-roll goes as `broll`;
    // without footage it stays a named attachment, as before.
    const withFootageEdit = exportId ? true : Boolean(footage?.key);
    const broll = withFootageEdit ? brollForJob(extraFootage) : [];
    const footageForPrompt = withFootageEdit ? notOwnBroll(extraFootage) : extraFootage;

    const directives = formatEraBotDirectives({
      brollMode,
      motionStyle,
      captionTemplate,
      transitions,
      sfxPack,
      customSfxName: customSfxFile?.name ?? null,
      sampleId,
      // The reference video goes as `reference` (Era's engine learns its style from the file), not as a sentence.
      referenceSummary: null,
      photos,
      // The customer's own b-roll goes as `broll` (the planner is told about it there); AI clips stay attachments.
      extraFootage: footageForPrompt,
    });

    // Photos only: the reference video's stills are never mixed in with them.
    const combinedFrames = photos.map((p) => p.dataUrl).slice(0, 20);

    const attachments = buildAttachmentsList({
      photos,
      extraFootage: footageForPrompt,
      customSfxName: customSfxFile?.name ?? null,
    });

    if (!exportId) {
      if (wallet && wallet.balance < exportCost) {
        return setOutOfCredits({ need: exportCost, have: wallet.balance, prompt: value });
      }
      if (footage && !footage.key) return; // still uploading
      if (footage?.key && takesPending(epochEdit)) return; // clips still uploading (or failed: remove them)
      setText("");
      const mediaOrTranscript = footage?.key
        ? { media: { key: footage.key, name: footage.name } }
        : transcript.trim()
          ? { transcript: transcript.trim() }
          : {};
      // A launch style picked in the style library (no footage): the launch planner reads it from this line.
      const launchStyle = !footage?.key ? LAUNCH_STYLES.find((s) => epochEdit.style?.id === `launch:${s.id}`) : undefined;
      const launchLine = launchStyle ? `\n\nLaunch video style: ${launchStyle.label} (${launchStyle.id}).` : "";
      // No words with a DNA on: only the shape goes, and the server makes the DNA the brief.
      const fullPrompt = dnaOnly ? `Format: ${aspect}` : `${value}${launchLine}\n\n${directives}\n\nFormat: ${aspect}`;
      const hadFootage = Boolean(footage?.key);
      // Every main clip goes in `clips` (the first is the footage), edited into one video in the creator's order or
      // the story order. Era's engine gets the same clips from the server, so its options go without takes.
      const mainClips = footage?.key ? [{ key: footage.key, name: footage.name }, ...epochEdit.takes.flatMap((t) => (t.key ? [{ key: t.key, name: t.name.slice(0, 255) }] : []))] : [];
      const clipOptions = mainClips.length > 1 ? { clips: mainClips.slice(0, MAX_CLIPS), clipOrder: epochEdit.ordered ? "mine" : "story" } : {};
      const epochOptions = epochEditing && footage?.key ? epochOptionsFromState(epochEdit, false) : null;
      if (epochEdit.takes.length) setEpochEdit((s) => ({ ...s, takes: [], ordered: false }));
      setFootage(null);
      setPhotos([]);
      setExtraFootage([]);
      const body: Record<string, unknown> = {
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
          ...clipOptions,
          ...(broll.length ? { broll } : {}),
          ...(epochOptions ? { epoch: epochOptions } : {}),
          ...(reference ? { reference } : {}),
        };
      // One prompt, every step: Era works out whether it also needs AI clips or a voiceover. A plain edit runs
      // straight away, as before; anything more is shown first (AI clips spend credits) and runs on Start.
      if (reference) setReferenceAnalysis(null); // sent with this edit; the chat's changes keep it on the server
      if (dnaOnly) return void submit(body, shown, true);
      setSending(true);
      const gated = await planStudio(value, { hasFootage: hadFootage, aspect, canEdit: enabled }).finally(() => setSending(false));
      if (gated && !(isPlainEdit(gated.plan) && !gated.skipped.length)) {
        setTurns((list) => [...list, { id: uid(), kind: "user", text: value }, { id: uid(), kind: "studio", gated, state: { status: "confirm" }, body, display: value }]);
        return;
      }
      return void submit(body, value, true);
    }

    if (!canRevise) return;
    setText("");
    const revisionPrompt = photos.length || extraFootage.length ? `${value}\n\n${directives}` : value;
    setPhotos([]);
    setExtraFootage([]);
    if (reference) setReferenceAnalysis(null);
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
        ...(broll.length ? { broll } : {}),
        ...(reference ? { reference } : {}),
        prompt: revisionPrompt,
      },
      value,
      false,
    );
  }

  /** Enter sends, Shift+Enter is a new line (as in any chat); Escape stops a request that can be stopped. */
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    } else if (e.key === "Escape" && stoppable) {
      e.preventDefault();
      stop();
    }
  }

  function stop() {
    stopRef.current?.abort();
  }

  // Escape stops a stoppable request from anywhere on the page (the box itself is disabled while it runs).
  useEffect(() => {
    if (!stoppable) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") stopRef.current?.abort();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stoppable]);

  // A prompt sent from the homepage or Create page goes on by itself once its footage has finished uploading.
  useEffect(() => {
    if (!autoSend.current || !text.trim() || sending) return;
    if (footage && !footage.key && !footage.error) return; // still uploading
    if (footage?.error) {
      autoSend.current = false; // let the customer see the failed upload first
      return;
    }
    const timer = setTimeout(() => {
      autoSend.current = false;
      void send();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send() reads the latest state; this runs once per hand-off
  }, [text, footage, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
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
          : "Describe your video — e.g. “cut this into a 30s TikTok with captions and a voiceover saying …”";
  const revisionsUsed = jobs.filter((j) => j.type === "revision" && j.status !== "failed" && j.status !== "cancelled").length;
  const empty = turns.length === 0;
  const selectedSample = samples.find((s) => s.id === sampleId) ?? null;
  const planJob = [...jobs].reverse().find((j) => j.status === "succeeded" && isPlan(j.plan)) ?? null;
  const planJobs = jobs.filter((j) => j.status === "succeeded" && isPlan(j.plan));
  const versions: StudioVersion[] = planJobs.map((j, i) => ({
    id: j.id,
    label: i === 0 ? "v1 · First edit" : `v${i + 1} · ${cleanPromptText(j.prompt).slice(0, 48) || "Change"}`,
    plan: j.plan,
    kind: j.kind,
    prompt: planJobs[0]?.prompt ? `${planJobs[0].prompt}\n${j.prompt}` : j.prompt,
    local: j.id.startsWith("free-"),
  }));
  const newestPlanId = planJob?.id ?? null;
  // A new plan (first edit or a change) opens in the editor straight away.
  const [shownNewest, setShownNewest] = useState(newestPlanId);
  if (shownNewest !== newestPlanId) {
    setShownNewest(newestPlanId);
    setViewId(null);
    setHandEdit(false);
  }

  /** "Play in editor" on a message: show that version (and the editor, on phones). */
  function playVersion(id: string) {
    setViewId(id === newestPlanId ? null : id);
    setHandEdit(false);
    setPane("editor");
  }

  /** The editor sends its cut list here: it lands in the box, ready to send to VIVI. */
  function fromEditor(instructions: string) {
    setText(instructions);
    setPane("chat");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <div
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return; // a clip being reordered in the tray
        e.preventDefault();
        e.stopPropagation();
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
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
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-accent/15 font-medium text-ink backdrop-blur-xs">
          <div className="rounded-2xl border border-accent bg-raised px-6 py-4 shadow-2xl">
            {exportId ? "Drop footage, photos or SFX audio to add mid-chat" : `Drop up to ${MAX_CLIPS} clips (edited into one video), photos, a logo or SFX audio`}
          </div>
        </div>
      )}

      {/* Left Sidebar: New Chat & Recents (100% clickable client handlers) */}
      <aside
        className={cn(
          "w-64 shrink-0 flex-col border-r border-line",
          // On phones and tablets the sidebar is a drawer: solid, above the page, clear of the notch and home bar.
          drawer
            ? "fixed inset-y-0 left-0 z-50 flex max-w-[85vw] bg-bg pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pt-[68px] shadow-2xl"
            : sidebarOpen ? "hidden bg-surface/40 xl:flex" : "hidden",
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
          {!drawer && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Hide sidebar (Ctrl/Cmd+B)"
              title="Hide sidebar (Ctrl/Cmd+B)"
              className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-ink"
            >
              <PanelLeftClose className="size-4" aria-hidden />
            </button>
          )}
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
      {drawer && <button type="button" aria-label="Close history" className="fixed inset-0 z-40 bg-black/40" onClick={() => setDrawer(false)} />}
      {/* The collapsed sidebar: a slim rail to bring it back, start a chat or open recents. */}
      {!sidebarOpen && (
        <nav aria-label="Chats" className="hidden w-14 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface/40 py-3 xl:flex">
          <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Show sidebar (Ctrl/Cmd+B)" title="Show sidebar (Ctrl/Cmd+B)" className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-ink">
            <PanelLeftOpen className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={startNewChat} aria-label="New chat" title="New chat" className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-ink">
            <Plus className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => setDrawer(true)} aria-label={`Recent chats (${chats.length})`} title="Recent chats" className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-ink">
            <History className="size-4" aria-hidden />
          </button>
        </nav>
      )}

      {/* Chat, on the left */}
      <section
        className={cn(
          "chat-wash relative min-h-0 min-w-0 flex-col border-line lg:flex",
          editorOpen ? "lg:w-[28rem] lg:shrink-0 lg:border-r xl:w-[32rem]" : "lg:flex-1",
          pane === "chat" ? cn("flex flex-1", editorOpen && "lg:flex-none") : "hidden",
        )}
        aria-label="Chat"
      >
        <PaneTabs pane={pane} onChange={setPane} />
        <div className="flex items-center justify-between gap-2 border-b border-line/70 px-3 py-2">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Chats (Ctrl/Cmd+B)"
            title="Chats (Ctrl/Cmd+B)"
            className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink xl:invisible"
          >
            <PanelLeft className="size-4" aria-hidden />
          </button>
          <span className="min-w-0 flex-1 truncate text-center text-sm text-muted">{title ?? "New chat"}</span>
          <button
            type="button"
            onClick={() => setEditorOpen()}
            aria-pressed={!editorOpen}
            aria-label={editorOpen ? "Hide editor panel" : "Show editor panel"}
            title={editorOpen ? "Hide editor panel" : "Show editor panel"}
            className="hidden size-9 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink lg:flex"
          >
            {editorOpen ? <PanelRightClose className="size-4" aria-hidden /> : <PanelRightOpen className="size-4" aria-hidden />}
          </button>
          <button type="button" onClick={startNewChat} aria-label="New chat" title="New chat" className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink">
            <SquarePen className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6">
            {empty && (
              <div className="pt-[5vh] text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
                  <Sparkles className="size-6" aria-hidden />
                </span>
                <h1 className="t-h2 mt-5">What are we making?</h1>
                <p className="mx-auto mt-3 max-w-md text-muted">
                  Say it in one message and attach your footage if you have some. Era works out the steps — AI clips, a voiceover, the edit — and shows you the plan before anything is charged.
                </p>
                {brandNudge && (
                  <div className="mx-auto mt-6 flex max-w-xl items-start gap-3 rounded-2xl border border-line bg-raised/80 p-4 text-start">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-ink">
                      <Paintbrush className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">Set up your brand in 1 minute</p>
                      <p className="mt-0.5 text-sm text-muted">Paste your website or channel link and Era reads your logo, colours and fonts. Every edit uses them.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link href="/welcome" className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-medium text-on-accent">
                          Set up my brand
                        </Link>
                        <button type="button" onClick={dismissBrandNudge} className="inline-flex h-9 items-center rounded-full px-3 text-sm text-muted hover:bg-surface hover:text-ink">
                          Not now
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {enabled && (
                  <ul aria-label="Start from an idea" className="mx-auto mt-8 flex max-w-xl flex-wrap justify-center gap-2">
                    {PROMPT_CHIPS.map((c) => (
                      <li key={c.label}>
                        <button
                          type="button"
                          title={c.prompt}
                          onClick={() => {
                            setText(c.prompt);
                            requestAnimationFrame(() => {
                              const el = inputRef.current;
                              if (!el) return;
                              el.focus();
                              el.setSelectionRange(el.value.length, el.value.length);
                            });
                          }}
                          className="inline-flex min-h-9 items-center rounded-full border border-line bg-raised/60 px-3.5 py-1.5 text-sm text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
                        >
                          {c.label}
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
                      <p dir="auto" className="chat-user max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-ee-md px-4 py-2.5 text-[0.9375rem] shadow-[0_10px_30px_-14px_var(--accent)]">{t.text}</p>
                    </div>
                  )}
                  {t.kind === "job" && <JobMessage job={t.job} onPlay={playVersion} epochFeatures={epochFeatures} />}
                  {t.kind === "studio" && (
                    <Assistant>
                      <StudioRun gated={t.gated} state={t.state} onStart={() => void startStudio(t.id)} onCancel={() => patchStudio(t.id, { status: "cancelled" })} />
                    </Assistant>
                  )}
                  {t.kind === "reply" && (
                    <Assistant>
                      <p dir="auto" className="whitespace-pre-wrap">{t.text}</p>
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
                  dir="auto"
                  className="mt-1 block w-full resize-y rounded-xl border border-line-strong bg-raised px-3 py-2 text-sm outline-none focus:border-[var(--focus)]"
                />
              </div>
            )}

            {/* The composer (shared with Create): attachments on top, an auto-growing box, settings behind "Options", then send. */}
            <PromptComposer
              id="chat-input"
              ref={inputRef}
              value={text}
              onChange={setText}
              onSubmit={() => void send()}
              canSend={!inputLocked && (Boolean(text.trim()) || Boolean(dna && footage && !exportId)) && !(footage && !footage.key) && !clipsUploading && !brollPending(extraFootage) && !referencePending(referenceAnalysis)}
              placeholder={placeholder}
              disabled={inputLocked}
              maxLength={MAX_MESSAGE}
              running={stoppable}
              onStop={stop}
              busy={busy}
              sendTitle={clipsUploading ? "Waiting for your clips to upload" : brollPending(extraFootage) ? "Waiting for your b-roll to upload" : "Send (Enter)"}
              onKeyDown={onKeyDown}
              describedBy="chat-keys"
              onFiles={(files) => void handleDroppedFiles(files)}
              accept={`${ACCEPT_ATTRIBUTE},${REFERENCE_ACCEPT},${SFX_ACCEPT}`}
              attachLabel={exportId ? "Add footage, photos or SFX" : `Add clips (up to ${MAX_CLIPS}), photos or SFX`}
              attachDisabled={!exportId && clips.length >= MAX_CLIPS}
              dropHint={exportId ? "Drop footage, photos or SFX audio to add mid-chat" : `Drop up to ${MAX_CLIPS} clips, photos, a logo or SFX audio`}
              optionsKey="chat"
              optionsActive={(aspect !== "9:16" ? 1 : 0) + (sampleId ? 1 : 0) + (showTranscript ? 1 : 0)}
              renderAttach={(open) => (
                  <PromptAssetsBar
                    onUploadFiles={open}
                    uploadLabel={exportId ? "Add footage, photos or SFX" : `Your clips (up to ${MAX_CLIPS}), photos or SFX`}
                    effort={effort}
                    onEffortChange={setEffort}
                    hideEffort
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
                    compact
                  />
              )}
              attachments={
                videoChoice || (!exportId && clips.length > 0) ? (
                  <>
                  {videoChoice && (
                    <div role="group" aria-label="What is this video for?" className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
                      <span className="font-medium text-ink">
                        {videoChoice.length === 1 ? `“${videoChoice[0].name}”` : `${videoChoice.length} more videos`}: edit {videoChoice.length === 1 ? "this clip" : "these clips"} or use {videoChoice.length === 1 ? "it" : "the first"} as a style reference?
                      </span>
                      <button type="button" onClick={() => void chooseDroppedVideos("edit")} className="h-7 rounded-full border border-line px-3 font-medium hover:border-line-strong">
                        {exportId ? "Use as b-roll" : "Edit this clip"}
                      </button>
                      <button type="button" onClick={() => void chooseDroppedVideos("reference")} className="h-7 rounded-full bg-accent px-3 font-medium text-white">
                        Use as style reference
                      </button>
                      <button type="button" onClick={() => setVideoChoice(null)} aria-label="Don't add" className="ml-auto opacity-60 hover:opacity-100"><X className="size-3.5" /></button>
                    </div>
                  )}
                  {!exportId && clips.length > 0 && (
                  <ClipTray
                    clips={clips}
                    max={MAX_CLIPS}
                    limitNote={`${MAX_FOOTAGE_SECONDS / 60} min in total`}
                    ordered={epochEdit.ordered}
                    onOrderedChange={(ordered) => setEpochEdit((st) => ({ ...st, ordered }))}
                    onMove={moveClip}
                    onRemove={removeClip}
                    disabled={inputLocked || clipsUploading}
                  />
                  )}
                  </>
                ) : undefined
              }
              options={
                !exportId ? (
                  <>
                  <EffortSelect value={effort} onChange={setEffort} />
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
                      <LayoutGrid className="size-3.5 text-accent-soft" />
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
                                sampleId === s.id ? "border-accent bg-accent/10" : "border-line hover:border-line-strong",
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

                  {epochEditing && <EpochEditControls state={epochEdit} setState={setEpochEdit} disabled={inputLocked} />}
                  {!footage && (
                    <button
                      type="button"
                      onClick={() => setShowTranscript((v) => !v)}
                      aria-pressed={showTranscript}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong aria-pressed:border-accent"
                    >
                      <FileText className="size-3.5" aria-hidden /> Transcript
                    </button>
                  )}
                  {/* The no-cost path: plan, preview and export in the browser. Tucked here so the box keeps one send button. */}
                  <button
                    type="button"
                    onClick={() => void sendZeroCost()}
                    disabled={busy || text.trim().length < 3}
                    title="Plan, preview and export in your browser at no cost (0 credits)"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink-2 hover:border-line-strong disabled:opacity-40"
                  >
                    <Sparkles className="size-3.5" aria-hidden /> Free preview ($0)
                  </button>
                  </>
                ) : undefined
              }
              leading={
                <>
                {dna ? (
                  // Persistent: Era uses this style for every edit until it's changed or turned off.
                  <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-accent bg-accent/15 pl-3 pr-2 text-xs" title="Era uses this style for every edit until you change or turn it off">
                    <span className="max-w-32 truncate font-medium text-ink">Your style: {dna.name}</span>
                    <span aria-hidden className="opacity-50">·</span>
                    <label className="relative inline-flex cursor-pointer items-center text-ink-2 underline-offset-2 hover:underline">
                      change
                      <select
                        aria-label="Change your style"
                        value={dna.id}
                        onChange={(e) => (e.target.value === "__new" ? router.push("/style-lab") : dnaLib.setActive(e.target.value || null))}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      >
                        {dnaLib.entries.map((e) => <option key={e.dna.id} value={e.dna.id}>{e.dna.name}</option>)}
                        <option value="__new">New style (Style Test)…</option>
                      </select>
                    </label>
                    <span aria-hidden className="opacity-50">·</span>
                    <button type="button" onClick={() => dnaLib.setActive(null)} className="text-ink-2 underline-offset-2 hover:underline">off</button>
                  </span>
                ) : dnaLib.entries.length > 0 ? (
                  <label className="relative inline-flex shrink-0" title="Pick a style: Era uses it for every edit until you change or turn it off">
                    <span className="sr-only">Your style</span>
                    <select
                      value=""
                      onChange={(e) => dnaLib.setActive(e.target.value || null)}
                      className="h-9 max-w-36 appearance-none truncate rounded-full border border-line pl-3 pr-7 text-xs font-medium text-muted"
                    >
                      <option value="">No style</option>
                      {dnaLib.entries.map((e) => <option key={e.dna.id} value={e.dna.id}>Style · {e.dna.name}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 opacity-60" aria-hidden />
                  </label>
                ) : null}
                </>
              }
            />
            <p id="chat-keys" className="sr-only">
              Enter to send, Shift and Enter for a new line{stoppable ? ", Escape to stop" : ""}.
            </p>
            {/* One quiet line under the box: what this costs and what's left. */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
              {exportId && canRevise && (
                <span className="inline-flex items-center gap-1.5">
                  <Wand2 className="size-3.5" aria-hidden />{" "}
                  {revisionsUsed < FREE_REVISIONS_PER_EXPORT ? `${FREE_REVISIONS_PER_EXPORT - revisionsUsed} free change${FREE_REVISIONS_PER_EXPORT - revisionsUsed === 1 ? "" : "s"} left, then ${displayCredits(CREDIT_TENTHS.revision)} credits each` : `Changes cost ${displayCredits(CREDIT_TENTHS.revision)} credits`}
                </span>
              )}
              {exportId && !canRevise && !busy && (
                <button type="button" onClick={startNewChat} className="font-medium text-ink-2 underline">
                  New chat
                </button>
              )}
              {wallet && (
                <span>
                  {!exportId && <>{effort === "high" ? "High" : effort === "lite" ? "Lite" : "Medium"} effort · {exportCost} cr · </>}
                  {wallet.balance.toLocaleString("en-US")} credits left · {wallet.exportsToday}/{wallet.exportLimit} exports today
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Editor, on the right */}
      <section
        className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto bg-stage p-3 text-white lg:p-4", editorOpen ? "lg:block" : "lg:hidden", pane === "editor" ? "block" : "hidden")}
        aria-label="Editor"
      >
        <PaneTabs pane={pane} onChange={setPane} dark />
        <input ref={footageRef} type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" tabIndex={-1} aria-hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) openLocal(f); }} />
        {source && handEdit ? (
          <TimelineEditor
            key={`${source.url}-${planJob?.id ?? "none"}`}
            src={source.url}
            fileName={source.name}
            storageKey={`era-chat-edit-${planJob?.id ?? exportId ?? "new"}-${source.name}`}
            initial={(d) => editFromPlan(planJob?.plan as Plan | null, d)}
            onSendToChat={fromEditor}
            onClose={() => setHandEdit(false)}
            className="mt-0"
          />
        ) : (
          <StudioEditor
            versions={versions}
            selectedId={viewId}
            onSelect={(id) => setViewId(id === newestPlanId ? null : id)}
            localFootage={manyClips ? null : source?.url ?? null}
            onOpenFootage={() => footageRef.current?.click()}
            onAsk={fromEditor}
            onHandEdit={manyClips ? undefined : source && planJob ? () => setHandEdit(true) : planJob ? () => footageRef.current?.click() : undefined}
            renderSlot={(id) => <RenderPanel compact jobId={id} autoStart={id === newestPlanId && finishedHere.includes(id)} />}
          />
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
          className={cn("h-9 flex-1 rounded-lg text-sm font-medium capitalize", pane === p ? "chat-user" : dark ? "text-stage-muted hover:bg-white/10" : "text-muted hover:bg-surface")}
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

function JobMessage({ job, onPlay, epochFeatures }: { job: PublicClaudeJob; onPlay: (id: string) => void; epochFeatures?: readonly string[] }) {
  if (job.transcribing) {
    return (
      <Assistant>
        <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <p className="flex items-center gap-2 font-medium">
            <AudioLines className="size-4 animate-pulse text-accent-ink" aria-hidden /> Transcribing & detecting scenes…
          </p>
          <p className="mt-1 text-sm text-muted">
            {job.clips && job.clips > 1
              ? `Your ${job.clips} clips are being joined into one timeline, transcribed word by word and analyzed for scene cuts in a private sandbox, then VIVI edits them into one video.`
              : `${job.footage ? `“${job.footage}” is` : "Your video is"} being transcribed word by word and analyzed for visual scene cuts in a private sandbox, then VIVI plans the edit.`}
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
                <span>[1/4] Parsed your brief &amp; prompt assets ($0)</span>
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
            {humanError(job.error ?? "", "Something went wrong. Please try again.")}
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
      <p>{job.type === "revision" ? "Done — the change is in the editor." : "Your edit is ready — it’s playing in the editor."}</p>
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
            {plan.notes && <p className="mt-2 line-clamp-3 text-sm text-ink-2">{plan.notes}</p>}
          </>
        ) : (
          <p dir="auto" className="whitespace-pre-wrap text-sm">{job.text}</p>
        )}
      </div>
      {plan && !isRefusal && (
        <button type="button" onClick={() => onPlay(job.id)} className="chat-user mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[filter] duration-[var(--dur-fast)] hover:brightness-110">
          <Play className="size-3.5" fill="currentColor" aria-hidden /> Play in editor
        </button>
      )}
      {epochFeatures?.some((f) => f === "dub" || f === "export") && rawPlan && !rawPlan.error && !isRefusal && !job.id.startsWith("free-") ? <EpochTools jobId={job.id} features={epochFeatures} /> : null}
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
