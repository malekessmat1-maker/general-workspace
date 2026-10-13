"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { Activity, ArrowUp, Check, ChevronDown, Clapperboard, FileVideo, Film, ImageIcon, ImagePlus, Loader2, Paperclip, Palette, RotateCcw, Scissors, Sparkles, X } from "lucide-react";
import { upload as blobUpload } from "@vercel/blob/client";
import { LookScene } from "@/components/looks/LookScene";
import { looks, getLook, type LookId } from "@/content/looks";
import { useAccount } from "@/components/layout/AccountMenu";
import { loadBrief } from "@/hooks/useStoredBrief";
import type { Brief } from "@/lib/brief";
import { type RetentionPlan, defaultRetention, retentionPaces, retentionTechniques } from "@/lib/retention";
import { MODEL_NAME, durationsFor, getOutput, outputCredits, outputs, type Output } from "@/lib/credits";
import { ACCEPT_ATTRIBUTE, MAX_FILES_PER_PROJECT, MAX_REFERENCE_BYTES, MAX_REFERENCE_IMAGES, MAX_UPLOAD_BYTES, REFERENCE_ACCEPT, formatBytes, referenceTypeFor, resolveVideoType } from "@/lib/storage/config";
import { savePendingChat } from "@/lib/chat-handoff";
import { cn } from "@/lib/cn";

export type Mode = "generate" | "edit";
type Aspect = "9:16" | "16:9" | "1:1" | "4:5";

type Attachment = {
  id: string;
  file: File;
  status: "uploading" | "done" | "error";
  progress: number;
  key?: string;
  duration?: number;
  error?: string;
  abort?: () => void;
};

export type Draft = { mode: Mode; output?: Output; prompt: string; lookId: LookId | null; aspect: Aspect; duration: number };
const DRAFT_KEY = "era.composer.draft.v1";

export function saveDraft(d: Draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {}
}
function takeDraft(): Partial<Draft> | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    localStorage.removeItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<Draft>) : null;
  } catch {
    return null;
  }
}

const examples: Record<Output, string[]> = {
  motion: [
    "A 30-second explainer on how compound interest works, warm and simple",
    "Launch teaser for my budgeting app — dark, premium, one bold accent",
    "The Silk Road in 45 seconds, told on a map with routes drawing on",
  ],
  director: [
    "Cut this podcast into a tight vertical short with bold captions and pop-ups on key words",
    "Turn this product demo into a 60-second ad with tracked labels",
    "Make my vlog feel cinematic: punchy captions, text behind me, a clean end card",
  ],
  retention: [
    "Cut this 12-minute podcast into a 60-second short that hooks in the first second",
    "Make my talking-head video fast-paced: no pauses, punch-ins and b-roll on every point",
    "Turn this vlog into a high-retention YouTube video with sound design and a strong open",
  ],
  graphic: [
    "A lower third for Maya Brooks, Founder of Northbound",
    "An end card for my app Flow: logo spin, tagline, download button",
    "A stat card that counts up to $1M in revenue",
  ],
  cut: [
    "Tighten the pauses and add clean captions",
    "Tidy up my talking-head video and add a warm colour grade",
    "Cut the best 30 seconds into a vertical clip with captions",
  ],
};

const outputIcons = { motion: Sparkles, director: Clapperboard, retention: Activity, graphic: Film, cut: Scissors } as const;

const placeholders: Record<Output, string> = {
  motion: "Describe the video you want — topic, tone, length, anything…",
  director: "Attach your footage and tell VIVI how to cut and animate it…",
  retention: "Attach your footage and tell VIVI who it’s for and where it’s going (Shorts, YouTube, TikTok…)",
  graphic: "Describe the graphic — what it says and how it should move…",
  cut: "Attach your footage and tell us what to tighten…",
};

function readDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (v?: number) => {
      URL.revokeObjectURL(url);
      resolve(v && Number.isFinite(v) ? v : undefined);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(video.duration);
    video.onerror = () => done(undefined);
    setTimeout(() => done(undefined), 8000);
    video.src = url;
  });
}

function putWithProgress(url: string, headers: Record<string, string>, file: File, onProgress: (p: number) => void) {
  const xhr = new XMLHttpRequest();
  const done = new Promise<void>((resolve, reject) => {
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error — retry."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(file);
  });
  return { done, abort: () => xhr.abort() };
}

/**
 * The prompt box. `variant="hero"` is the compact homepage version: it hands
 * the draft to /create. `variant="full"` uploads footage and submits projects.
 */
export function Composer({ variant = "full", initialOutput = "motion", initialLook = null, studio = false }: { variant?: "hero" | "full"; initialOutput?: Output; initialLook?: LookId | null; studio?: boolean }) {
  const router = useRouter();
  const { account, ready } = useAccount();
  const [output, setOutputState] = useState<Output>(initialOutput);
  const mode: Mode = getOutput(output).mode;
  const [prompt, setPrompt] = useState("");
  const [lookId, setLookId] = useState<LookId | null>(initialLook);
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState<number>(15);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [retention, setRetention] = useState<RetentionPlan>(defaultRetention);
  const [files, setFiles] = useState<Attachment[]>([]);
  /** Reference images for a generated video (only when instant generation is on). */
  const [refs, setRefs] = useState<Attachment[]>([]);
  const [visuals, setVisuals] = useState<"graphics" | "mixed">("graphics");
  const [voice, setVoice] = useState<"auto" | "on" | "off">("auto");
  const [music, setMusic] = useState<"auto" | "on" | "off">("auto");
  const [dragging, setDragging] = useState(false);
  const [picker, setPicker] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [submit, setSubmit] = useState<{ status: "idle" | "sending" } | { status: "error"; message: string; code?: string } | { status: "done"; ref: string; credits: number }>({ status: "idle" });
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const ids = { prompt: useId(), picker: useId() };

  // Restore a draft handed over from the homepage or kept across sign-up.
  useEffect(() => {
    const d = takeDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage
    setBrief(loadBrief());
    if (!d || variant === "hero") return;
    if (d.output && outputs.some((o) => o.id === d.output)) setOutputState(d.output);
    else if (d.mode) setOutputState(d.mode === "edit" ? "director" : "motion");
    if (d.prompt) setPrompt(d.prompt);
    if (d.lookId && !initialLook) setLookId(getLook(d.lookId)?.id ?? null);
    if (d.aspect) setAspect(d.aspect);
    if (d.duration) setDuration(d.duration);
  }, [variant, initialLook]);

  /** Switch output; a generated output keeps the length only if that output offers it. */
  function setOutput(next: Output) {
    setOutputState(next);
    const allowed = durationsFor(next);
    if (getOutput(next).mode === "generate" && !allowed.includes(duration)) setDuration(allowed[0]);
  }

  // Auto-grow the textarea like a chat box.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, variant === "hero" ? 160 : 280)}px`;
  }, [prompt, variant]);

  const patchFile = useCallback((id: string, p: Partial<Attachment>) => setFiles((l) => l.map((f) => (f.id === id ? { ...f, ...p } : f))), []);
  const patchRef = useCallback((id: string, p: Partial<Attachment>) => setRefs((l) => l.map((f) => (f.id === id ? { ...f, ...p } : f))), []);

  const uploadOne = useCallback(
    async (a: Attachment, purpose: "footage" | "reference" = "footage") => {
      const patch = purpose === "reference" ? patchRef : patchFile;
      patch(a.id, { status: "uploading", progress: 0, error: undefined });
      try {
        const [res, seconds] = await Promise.all([
          fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileName: a.file.name, contentType: a.file.type, size: a.file.size, purpose }) }),
          purpose === "footage" ? readDuration(a.file) : Promise.resolve(undefined),
        ]);
        const data = (await res.json()) as { driver?: string; key?: string; contentType?: string; target?: { url: string; headers: Record<string, string> }; error?: string };
        if (!res.ok || !data.key) throw new Error(data.error ?? "Couldn't start the upload.");
        if (data.driver === "blob") {
          const controller = new AbortController();
          patch(a.id, { abort: () => controller.abort() });
          const result = await blobUpload(data.key, a.file, {
            access: "private",
            handleUploadUrl: "/api/uploads/blob",
            contentType: data.contentType,
            multipart: a.file.size > 100 * 1024 * 1024,
            abortSignal: controller.signal,
            onUploadProgress: (e) => patch(a.id, { progress: e.percentage / 100 }),
          });
          patch(a.id, { status: "done", progress: 1, key: result.pathname, duration: seconds, abort: undefined });
        } else if (data.target) {
          const { done, abort } = putWithProgress(data.target.url, data.target.headers, a.file, (progress) => patch(a.id, { progress }));
          patch(a.id, { abort });
          await done;
          patch(a.id, { status: "done", progress: 1, key: data.key, duration: seconds, abort: undefined });
        } else throw new Error("Upload target missing.");
      } catch (err) {
        patch(a.id, { status: "error", error: (err as Error).message, abort: undefined });
      }
    },
    [patchFile, patchRef],
  );

  function requireAccount(): boolean {
    if (account) return true;
    if (!ready) return false; // still checking the session — never bounce a signed-in user
    saveDraft({ mode, output, prompt, lookId, aspect, duration });
    router.push(`/signup?next=${encodeURIComponent("/create")}`);
    return false;
  }

  function addFiles(list: FileList | File[]) {
    if (variant === "hero") {
      const editOutput: Output = mode === "edit" ? output : "director";
      saveDraft({ mode: "edit", output: editOutput, prompt, lookId, aspect, duration });
      router.push(`/create?output=${editOutput}`);
      return;
    }
    if (!requireAccount()) return;
    setNotice(null);
    if (mode !== "edit") setOutput("director");
    const rejected: string[] = [];
    const accepted: Attachment[] = [];
    for (const file of Array.from(list)) {
      if (!resolveVideoType(file.name, file.type)) rejected.push(`${file.name} isn’t a supported video`);
      else if (file.size > MAX_UPLOAD_BYTES) rejected.push(`${file.name} is over ${formatBytes(MAX_UPLOAD_BYTES)}`);
      else if (files.length + accepted.length >= MAX_FILES_PER_PROJECT) rejected.push(`max ${MAX_FILES_PER_PROJECT} files`);
      else accepted.push({ id: crypto.randomUUID(), file, status: "uploading", progress: 0 });
    }
    if (rejected.length) setNotice(rejected.join(" · "));
    if (accepted.length) {
      setFiles((l) => [...l, ...accepted]);
      accepted.forEach((a) => void uploadOne(a));
    }
  }

  function addImages(list: FileList | File[]) {
    if (!requireAccount()) return;
    setNotice(null);
    const rejected: string[] = [];
    const accepted: Attachment[] = [];
    for (const file of Array.from(list)) {
      if (!referenceTypeFor(file.name)) rejected.push(`${file.name} isn’t a PNG, JPEG or WebP`);
      else if (file.size > MAX_REFERENCE_BYTES) rejected.push(`${file.name} is over ${formatBytes(MAX_REFERENCE_BYTES)}`);
      else if (refs.length + accepted.length >= MAX_REFERENCE_IMAGES) rejected.push(`max ${MAX_REFERENCE_IMAGES} images`);
      else accepted.push({ id: crypto.randomUUID(), file, status: "uploading", progress: 0 });
    }
    if (rejected.length) setNotice(rejected.join(" · "));
    if (accepted.length) {
      setRefs((l) => [...l, ...accepted]);
      accepted.forEach((a) => void uploadOne(a, "reference"));
    }
  }

  /** Prompt-only outputs go straight to the video service when it's switched on. */
  const instant = studio && variant === "full" && mode === "generate";
  const uploading = files.some((f) => f.status === "uploading") || (instant && refs.some((f) => f.status === "uploading"));
  const ready_ = files.filter((f) => f.status === "done");
  const footageSeconds = ready_.reduce((n, f) => n + (f.duration ?? Math.max(5, (f.file.size * 8) / 8_000_000)), 0);
  const estimate = useMemo(
    () => (mode === "generate" ? outputCredits(output, duration) : footageSeconds > 0 ? outputCredits(output, footageSeconds, brief?.motion.types ?? "type1") : null),
    [mode, output, duration, footageSeconds, brief],
  );

  const missing =
    prompt.trim().length < 3 ? "Describe what you want" : mode === "edit" && ready_.length === 0 ? (uploading ? "Waiting for upload…" : "Attach your footage") : null;
  const canSend = !missing && !uploading && submit.status !== "sending";

  /** Prompt-only videos continue in the chat, where the finished video appears. */
  function toChat() {
    const tri = (v: "auto" | "on" | "off") => (v === "auto" ? undefined : v === "on");
    savePendingChat({
      prompt: prompt.trim(),
      output: output === "graphic" ? "graphic" : "motion",
      aspect,
      durationSeconds: duration,
      lookId,
      ...(output === "motion" ? { visuals, narration: tri(voice), music: tri(music) } : {}),
      references: refs.filter((r) => r.status === "done" && r.key).map((r) => ({ key: r.key!, name: r.file.name, size: r.file.size })),
    });
    router.push("/chat");
  }

  async function send() {
    if (variant === "hero" && studio && mode === "generate") {
      if (prompt.trim().length < 3) return;
      return toChat();
    }
    if (variant === "hero") {
      saveDraft({ mode, output, prompt, lookId, aspect, duration });
      router.push(`/create?output=${output}`);
      return;
    }
    if (!canSend || !requireAccount()) return;
    if (instant) return toChat();
    setSubmit({ status: "sending" });
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          output,
          prompt: prompt.trim(),
          lookId,
          aspect,
          durationSeconds: mode === "generate" ? duration : undefined,
          brief,
          ...(output === "retention" ? { retention } : {}),
          files: mode === "edit" ? ready_.map((f) => ({ key: f.key, name: f.file.name, size: f.file.size, duration: f.duration })) : [],
        }),
      });
      const data = (await res.json()) as { ref?: string; credits?: number; error?: string; code?: string };
      if (!res.ok || !data.ref) {
        setSubmit({ status: "error", message: data.error ?? "Something went wrong.", code: data.code });
        return;
      }
      setSubmit({ status: "done", ref: data.ref, credits: data.credits ?? 0 });
      window.dispatchEvent(new Event("era:credits"));
    } catch {
      setSubmit({ status: "error", message: "We couldn't reach the server. Check your connection and try again." });
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  if (submit.status === "done") {
    return (
      <div role="status" className="frame bg-raised p-6 sm:p-8">
        <span className="flex size-10 items-center justify-center rounded-full bg-success/15 text-success"><Check className="size-5" aria-hidden /></span>
        <h2 className="t-h3 mt-5">{mode === "generate" ? `${MODEL_NAME} is on it — your ${output === "graphic" ? "graphic" : "video"} is in the queue.` : "Footage received — VIVI is on it."}</h2>
        <p className="mt-2 text-ink-2">
          Project <strong className="font-mono">{submit.ref}</strong> · {submit.credits ? `${submit.credits} credits used` : "included with your plan"}. Track its status any time in My projects.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/projects" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-[0.9375rem] font-medium text-bg">View my projects</Link>
          <button
            type="button"
            onClick={() => {
              setSubmit({ status: "idle" });
              setPrompt("");
              setFiles([]);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-[0.9375rem]"
          >
            <RotateCcw className="size-4" aria-hidden /> Start another
          </button>
        </div>
      </div>
    );
  }

  const look = getLook(lookId);
  const dark = variant === "hero";

  return (
    <div className="w-full">
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
        onDrop={onDrop}
        className={cn(
          "relative rounded-[22px] border p-3 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.6)] transition-colors focus-within:border-[var(--focus)]",
          dark ? "border-white/15 bg-[#1b1b1e]/90 text-white backdrop-blur-md" : "border-line-strong bg-raised",
          dragging && "border-accent",
        )}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-[22px] bg-accent/15 font-medium">Drop footage to attach</div>
        )}

        {/* Attachments */}
        {files.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2" aria-label="Attached footage">
            {files.map((f) => (
              <li key={f.id} className={cn("relative flex max-w-[15rem] items-center gap-2 overflow-hidden rounded-xl border px-3 py-2 text-sm", dark ? "border-white/15" : "border-line bg-bg")}>
                <FileVideo className="size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate">{f.file.name}</span>
                  <span className={cn("block font-mono text-[11px]", f.status === "error" ? "text-danger" : "text-muted")}>
                    {f.status === "uploading" ? `${Math.round(f.progress * 100)}%` : f.status === "error" ? f.error : `${formatBytes(f.file.size)}${f.duration ? ` · ${Math.round(f.duration)}s` : ""}`}
                  </span>
                </span>
                {f.status === "error" && (
                  <button type="button" onClick={() => void uploadOne(f)} aria-label={`Retry ${f.file.name}`} className="rounded p-1 hover:bg-surface"><RotateCcw className="size-3.5" aria-hidden /></button>
                )}
                <button type="button" onClick={() => { f.abort?.(); setFiles((l) => l.filter((x) => x.id !== f.id)); }} aria-label={`Remove ${f.file.name}`} className="rounded p-1 hover:bg-surface">
                  <X className="size-3.5" aria-hidden />
                </button>
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent transition-[width]" style={{ width: `${f.status === "done" ? 0 : f.progress * 100}%` }} aria-hidden />
              </li>
            ))}
          </ul>
        )}

        {instant && refs.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2" aria-label="Reference images">
            {refs.map((f) => (
              <li key={f.id} className="relative flex max-w-[15rem] items-center gap-2 overflow-hidden rounded-xl border border-line bg-bg px-3 py-2 text-sm">
                <ImageIcon className="size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate">{f.file.name}</span>
                  <span className={cn("block font-mono text-[11px]", f.status === "error" ? "text-danger" : "text-muted")}>
                    {f.status === "uploading" ? `${Math.round(f.progress * 100)}%` : f.status === "error" ? f.error : `${formatBytes(f.file.size)} · reference`}
                  </span>
                </span>
                {f.status === "error" && (
                  <button type="button" onClick={() => void uploadOne(f, "reference")} aria-label={`Retry ${f.file.name}`} className="rounded p-1 hover:bg-surface"><RotateCcw className="size-3.5" aria-hidden /></button>
                )}
                <button type="button" onClick={() => { f.abort?.(); setRefs((l) => l.filter((x) => x.id !== f.id)); }} aria-label={`Remove ${f.file.name}`} className="rounded p-1 hover:bg-surface">
                  <X className="size-3.5" aria-hidden />
                </button>
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent transition-[width]" style={{ width: `${f.status === "done" ? 0 : f.progress * 100}%` }} aria-hidden />
              </li>
            ))}
          </ul>
        )}

        <label htmlFor={ids.prompt} className="sr-only">Describe your video</label>
        <textarea
          id={ids.prompt}
          ref={textRef}
          rows={variant === "hero" ? 2 : 3}
          value={prompt}
          maxLength={4000}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholders[output]}
          className={cn("block w-full resize-none bg-transparent px-2 py-1.5 text-[1.0625rem] leading-relaxed outline-none", dark ? "placeholder:text-white/45" : "placeholder:text-muted")}
        />

        {/* Toolbar */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium", dark ? "border-white/20 bg-white/[0.07] text-white" : "border-line-strong bg-surface text-ink")}
            title={`${MODEL_NAME} — Era’s video model`}
          >
            <span className="size-1.5 rounded-full bg-success shadow-[0_0_8px_var(--success)]" aria-hidden />
            {MODEL_NAME}
          </span>
          <ToolButton dark={dark} onClick={() => (variant === "hero" ? addFiles([]) : requireAccount() && fileRef.current?.click())} label={mode === "edit" ? "Attach footage (required)" : "Attach footage"}>
            <Paperclip className="size-4" aria-hidden />
            <span className="hidden sm:inline">{mode === "edit" ? "Attach footage" : "Footage"}</span>
          </ToolButton>
          <input ref={fileRef} type="file" multiple accept={ACCEPT_ATTRIBUTE} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
          {instant && (
            <>
              <ToolButton dark={dark} onClick={() => requireAccount() && imageRef.current?.click()} label="Add reference images (optional)">
                <ImagePlus className="size-4" aria-hidden />
                <span className="hidden sm:inline">Images</span>
              </ToolButton>
              <input ref={imageRef} type="file" multiple accept={REFERENCE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { if (e.target.files) addImages(e.target.files); e.target.value = ""; }} />
            </>
          )}

          <div className="relative">
            <ToolButton dark={dark} onClick={() => setPicker((v) => !v)} label="Choose a look" expanded={picker} controls={ids.picker}>
              <Palette className="size-4" aria-hidden />
              <span className="max-w-[9rem] truncate">{look?.name ?? "Any look"}</span>
              <ChevronDown className="size-3.5 opacity-60" aria-hidden />
            </ToolButton>
            {picker && (
              <div id={ids.picker} className="absolute bottom-[calc(100%+8px)] left-0 z-30 max-h-[24rem] w-[min(36rem,calc(100vw-3rem))] overflow-y-auto rounded-2xl border border-white/10 bg-[#161618] p-3 text-white shadow-2xl">
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="t-label text-white/60">Looks</p>
                  <button type="button" className="text-xs text-white/70 underline" onClick={() => { setLookId(null); setPicker(false); }}>Let Era choose</button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {looks.map((l) => (
                    <button key={l.id} type="button" onClick={() => { setLookId(l.id); setPicker(false); }} aria-pressed={lookId === l.id} className={cn("rounded-xl p-1 text-left ring-1 transition", lookId === l.id ? "ring-accent" : "ring-white/10 hover:ring-white/30")}>
                      <LookScene id={l.id} className="rounded-lg" />
                      <span className="mt-1 block px-1 text-xs">{l.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Select dark={dark} label="Aspect ratio" value={aspect} onChange={(v) => setAspect(v as Aspect)} options={[["9:16", "9:16 Vertical"], ["16:9", "16:9 Wide"], ["1:1", "1:1 Square"], ["4:5", "4:5 Feed"]]} />
          {mode === "generate" && (
            <Select dark={dark} label="Length" value={String(duration)} onChange={(v) => setDuration(Number(v))} options={durationsFor(output).map((d) => [String(d), `${d}s`])} />
          )}
          {instant && output === "motion" && (
            <>
              <Select dark={dark} label="Visuals" value={visuals} onChange={(v) => setVisuals(v as "graphics" | "mixed")} options={[["graphics", "Motion graphics only"], ["mixed", "Add AI footage where it fits"]]} />
              <Select dark={dark} label="Voiceover" value={voice} onChange={(v) => setVoice(v as "auto" | "on" | "off")} options={[["auto", "Voiceover: auto"], ["on", "Voiceover: on"], ["off", "Voiceover: off"]]} />
              <Select dark={dark} label="Music" value={music} onChange={(v) => setMusic(v as "auto" | "on" | "off")} options={[["auto", "Music: auto"], ["on", "Music: on"], ["off", "Music: off"]]} />
            </>
          )}
          {brief && variant === "full" && (
            <Link href="/style-lab" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm text-ink-2 hover:border-line-strong" title="Your saved style brief is attached">
              <Check className="size-3.5 text-success" aria-hidden /> Style brief
            </Link>
          )}

          <div className="ml-auto flex items-center gap-3">
            {estimate !== null && (
              <span className={cn("font-mono text-xs", dark ? "text-white/60" : "text-muted")} aria-live="polite">
                ≈ {estimate} cr
              </span>
            )}
            <button
              type="button"
              onClick={() => void send()}
              disabled={variant === "full" && !canSend}
              aria-label={missing ?? "Send"}
              title={missing ?? "Send (Enter)"}
              className={cn(
                "flex size-10 items-center justify-center rounded-full bg-accent text-on-accent transition-[opacity,transform] active:scale-95 disabled:opacity-35",
              )}
            >
              {submit.status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
      </div>

      {/* What VIVI makes */}
      <div role="radiogroup" aria-label="What should VIVI make?" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {outputs.map((o) => {
          const Icon = outputIcons[o.id];
          const on = output === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setOutput(o.id)}
              className={cn(
                "flex min-h-[3.25rem] items-start gap-2 rounded-2xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
                on
                  ? dark ? "border-white bg-white text-black" : "border-ink bg-ink text-bg"
                  : dark ? "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/35 hover:text-white" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
              )}
            >
              <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-tight">{o.name}</span>
                <span className={cn("mt-0.5 hidden text-xs leading-snug sm:block", on ? "opacity-70" : "opacity-60")}>{o.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {output === "retention" && variant === "full" && <RetentionPanel plan={retention} onChange={setRetention} />}

      {/* Status line */}
      <div className={cn("mt-3 min-h-5 text-sm", dark ? "text-white/65" : "text-muted")} aria-live="polite">
        {submit.status === "error" ? (
          <p role="alert" className="text-danger">
            {submit.message}{" "}
            {submit.code === "insufficient_credits" && <Link href="/settings?tab=billing" className="font-medium underline">Buy credits</Link>}
            {submit.code === "auth_required" && <Link href="/signup?next=/create" className="font-medium underline">Create a free account</Link>}
          </p>
        ) : notice ? (
          <p className="text-danger">{notice}</p>
        ) : variant === "full" && mode === "edit" && files.length === 0 ? (
          <p>{getOutput(output).name} needs footage — attach or drop a video (MP4, MOV, WebM, MKV · up to {formatBytes(MAX_UPLOAD_BYTES)}).</p>
        ) : ready && !account ? (
          <p>New accounts get 80 free credits. <Link href="/signup?next=/create" className={cn("font-medium underline", dark && "text-white")}>Sign up free</Link></p>
        ) : account && instant ? (
          <p>{account.unlimited ? "Unlimited credits" : `${account.balance.toLocaleString("en-US")} credits available`} · Your video is made with AI and appears in My projects as soon as it’s ready.</p>
        ) : account ? (
          <p>{account.unlimited ? "Unlimited credits" : `${account.balance.toLocaleString("en-US")} credits available`} · Enter to send, Shift + Enter for a new line</p>
        ) : null}
      </div>

      {/* Example prompts */}
      {!prompt && variant === "full" && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Example prompts">
          {examples[output].map((ex) => (
            <li key={ex}>
              <button type="button" onClick={() => { setPrompt(ex); textRef.current?.focus(); }} className="rounded-full border border-line px-3.5 py-2 text-left text-sm text-ink-2 hover:border-line-strong hover:text-ink">
                {ex}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ToolButton({ children, onClick, label, dark, expanded, controls }: { children: React.ReactNode; onClick: () => void; label: string; dark: boolean; expanded?: boolean; controls?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      aria-controls={controls}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors", dark ? "border-white/15 text-white/85 hover:border-white/35" : "border-line text-ink-2 hover:border-line-strong hover:text-ink")}
    >
      {children}
    </button>
  );
}

function Select({ label, value, onChange, options, dark }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[]; dark: boolean }) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn("h-9 appearance-none rounded-full border bg-transparent pl-3 pr-7 text-sm", dark ? "border-white/15 text-white/85 [&>option]:text-black" : "border-line text-ink-2")}
      >
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 opacity-60" aria-hidden />
    </label>
  );
}

/** The retention plan: how hard to pace the edit and which retention techniques to use. */
function RetentionPanel({ plan, onChange }: { plan: RetentionPlan; onChange: (p: RetentionPlan) => void }) {
  const toggle = (id: RetentionPlan["techniques"][number]) =>
    onChange({ ...plan, techniques: plan.techniques.includes(id) ? plan.techniques.filter((t) => t !== id) : [...plan.techniques, id] });
  const pace = retentionPaces.find((p) => p.id === plan.pace)!;
  return (
    <section aria-labelledby="retention-title" className="mt-4 rounded-[18px] border border-line bg-raised p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="retention-title" className="font-medium">Retention plan</h3>
        <p className="text-xs text-muted">{plan.techniques.length} of {retentionTechniques.length} techniques · {pace.name.toLowerCase()} pacing</p>
      </div>
      <p className="mt-1 text-sm text-ink-2">
        Retention editing cuts for watch time: win the first seconds, remove anything that isn’t moving the story, and reset attention at a steady rhythm.
      </p>

      <div role="radiogroup" aria-label="Pacing" className="mt-4 grid gap-2 sm:grid-cols-3">
        {retentionPaces.map((p) => {
          const on = plan.pace === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange({ ...plan, pace: p.id })}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
                on ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
              )}
            >
              <span className="block text-sm font-medium">{p.name}</span>
              <span className={cn("mt-0.5 block text-xs leading-snug", on ? "opacity-75" : "text-muted")}>{p.hint}</span>
            </button>
          );
        })}
      </div>

      <fieldset className="mt-4">
        <legend className="t-label mb-2 text-muted">Techniques</legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {retentionTechniques.map((t) => {
            const on = plan.techniques.includes(t.id);
            return (
              <li key={t.id}>
                <label
                  className={cn(
                    "flex h-full cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]",
                    on ? "border-accent/60 bg-accent/[0.06]" : "border-line hover:border-line-strong",
                  )}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(t.id)} className="sr-only" />
                  <span
                    aria-hidden
                    className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-accent bg-accent text-on-accent" : "border-line-strong")}
                  >
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{t.what}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
    </section>
  );
}
