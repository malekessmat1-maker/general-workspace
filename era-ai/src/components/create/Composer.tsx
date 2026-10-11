"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { ArrowUp, Check, ChevronDown, FileVideo, Loader2, Paperclip, Palette, RotateCcw, Sparkles, Upload, X } from "lucide-react";
import { upload as blobUpload } from "@vercel/blob/client";
import { LookScene } from "@/components/looks/LookScene";
import { looks, getLook, type LookId } from "@/content/looks";
import { useAccount } from "@/components/layout/AccountMenu";
import { loadBrief } from "@/hooks/useStoredBrief";
import type { Brief } from "@/lib/brief";
import { GENERATE_DURATIONS, editCredits, generateCredits } from "@/lib/credits";
import { ACCEPT_ATTRIBUTE, MAX_FILES_PER_PROJECT, MAX_UPLOAD_BYTES, formatBytes, resolveVideoType } from "@/lib/storage/config";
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

export type Draft = { mode: Mode; prompt: string; lookId: LookId | null; aspect: Aspect; duration: number };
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

const examples: Record<Mode, string[]> = {
  generate: [
    "A 30-second explainer on how compound interest works, warm and simple",
    "Launch teaser for my budgeting app — dark, premium, one bold accent",
    "The Silk Road in 45 seconds, told on a map with routes drawing on",
  ],
  edit: [
    "Cut this podcast into a tight vertical short with bold captions and pop-ups on key words",
    "Tidy up my talking-head video, add lower thirds and a clean end card",
    "Turn this product demo into a 60-second ad with tracked labels",
  ],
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
export function Composer({ variant = "full", initialMode = "generate" }: { variant?: "hero" | "full"; initialMode?: Mode }) {
  const router = useRouter();
  const { account, ready } = useAccount();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [prompt, setPrompt] = useState("");
  const [lookId, setLookId] = useState<LookId | null>(null);
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState<number>(15);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [picker, setPicker] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [submit, setSubmit] = useState<{ status: "idle" | "sending" } | { status: "error"; message: string; code?: string } | { status: "done"; ref: string; credits: number }>({ status: "idle" });
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ids = { prompt: useId(), picker: useId() };

  // Restore a draft handed over from the homepage or kept across sign-up.
  useEffect(() => {
    const d = takeDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage
    setBrief(loadBrief());
    if (!d || variant === "hero") return;
    if (d.mode) setMode(d.mode);
    if (d.prompt) setPrompt(d.prompt);
    if (d.lookId) setLookId(d.lookId);
    if (d.aspect) setAspect(d.aspect);
    if (d.duration) setDuration(d.duration);
  }, [variant]);

  // Auto-grow the textarea like a chat box.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, variant === "hero" ? 160 : 280)}px`;
  }, [prompt, variant]);

  const patch = useCallback((id: string, p: Partial<Attachment>) => setFiles((l) => l.map((f) => (f.id === id ? { ...f, ...p } : f))), []);

  const uploadOne = useCallback(
    async (a: Attachment) => {
      patch(a.id, { status: "uploading", progress: 0, error: undefined });
      try {
        const [res, seconds] = await Promise.all([
          fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileName: a.file.name, contentType: a.file.type, size: a.file.size }) }),
          readDuration(a.file),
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
    [patch],
  );

  function requireAccount(): boolean {
    if (account) return true;
    if (!ready) return false; // still checking the session — never bounce a signed-in user
    saveDraft({ mode, prompt, lookId, aspect, duration });
    router.push(`/signup?next=${encodeURIComponent("/create")}`);
    return false;
  }

  function addFiles(list: FileList | File[]) {
    if (variant === "hero") {
      saveDraft({ mode: "edit", prompt, lookId, aspect, duration });
      router.push("/create?mode=edit");
      return;
    }
    if (!requireAccount()) return;
    setNotice(null);
    setMode("edit");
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

  const uploading = files.some((f) => f.status === "uploading");
  const ready_ = files.filter((f) => f.status === "done");
  const footageSeconds = ready_.reduce((n, f) => n + (f.duration ?? Math.max(5, (f.file.size * 8) / 8_000_000)), 0);
  const estimate = useMemo(
    () => (mode === "generate" ? generateCredits(duration) : footageSeconds > 0 ? editCredits(footageSeconds, brief?.motion.type ?? "type1") : null),
    [mode, duration, footageSeconds, brief],
  );

  const missing =
    prompt.trim().length < 3 ? "Describe what you want" : mode === "edit" && ready_.length === 0 ? (uploading ? "Waiting for upload…" : "Attach your footage") : null;
  const canSend = !missing && !uploading && submit.status !== "sending";

  async function send() {
    if (variant === "hero") {
      saveDraft({ mode, prompt, lookId, aspect, duration });
      router.push(`/create?mode=${mode}`);
      return;
    }
    if (!canSend || !requireAccount()) return;
    setSubmit({ status: "sending" });
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt: prompt.trim(),
          lookId,
          aspect,
          durationSeconds: mode === "generate" ? duration : undefined,
          brief,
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
        <h2 className="t-h3 mt-5">{mode === "generate" ? "Your video is in the queue." : "Footage received — we’re on it."}</h2>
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
      {/* Mode switch */}
      <div role="radiogroup" aria-label="What are you making?" className={cn("mb-3 inline-flex rounded-full p-1", dark ? "bg-white/10" : "bg-surface")}>
        {([
          ["generate", "Generate from prompt", Sparkles],
          ["edit", "Edit my footage", Upload],
        ] as const).map(([m, label, Icon]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors",
              mode === m ? (dark ? "bg-white text-black" : "bg-ink text-bg") : dark ? "text-white/75 hover:text-white" : "text-muted hover:text-ink",
            )}
          >
            <Icon className="size-3.5" aria-hidden /> {label}
          </button>
        ))}
      </div>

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

        <label htmlFor={ids.prompt} className="sr-only">Describe your video</label>
        <textarea
          id={ids.prompt}
          ref={textRef}
          rows={variant === "hero" ? 2 : 3}
          value={prompt}
          maxLength={4000}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={mode === "generate" ? "Describe the video you want — topic, tone, length, anything…" : "Attach your footage and tell us how to edit it…"}
          className={cn("block w-full resize-none bg-transparent px-2 py-1.5 text-[1.0625rem] leading-relaxed outline-none", dark ? "placeholder:text-white/45" : "placeholder:text-muted")}
        />

        {/* Toolbar */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <ToolButton dark={dark} onClick={() => (variant === "hero" ? addFiles([]) : requireAccount() && fileRef.current?.click())} label={mode === "edit" ? "Attach footage (required)" : "Attach footage"}>
            <Paperclip className="size-4" aria-hidden />
            <span className="hidden sm:inline">{mode === "edit" ? "Attach footage" : "Footage"}</span>
          </ToolButton>
          <input ref={fileRef} type="file" multiple accept={ACCEPT_ATTRIBUTE} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />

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
            <Select dark={dark} label="Length" value={String(duration)} onChange={(v) => setDuration(Number(v))} options={GENERATE_DURATIONS.map((d) => [String(d), `${d}s`])} />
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
          <p>Footage is required in this mode — attach or drop a video (MP4, MOV, WebM, MKV · up to {formatBytes(MAX_UPLOAD_BYTES)}).</p>
        ) : ready && !account ? (
          <p>New accounts get 80 free credits. <Link href="/signup?next=/create" className={cn("font-medium underline", dark && "text-white")}>Sign up free</Link></p>
        ) : account ? (
          <p>{account.unlimited ? "Unlimited credits" : `${account.balance.toLocaleString("en-US")} credits available`} · Enter to send, Shift + Enter for a new line</p>
        ) : null}
      </div>

      {/* Example prompts */}
      {!prompt && variant === "full" && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Example prompts">
          {examples[mode].map((ex) => (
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
