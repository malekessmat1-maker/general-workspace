"use client";

import Link from "next/link";
import { useCallback, useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, FileVideo, Loader2, RotateCcw, UploadCloud, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { captionAnimations, captionStyles } from "@/content/captions";
import { getMotionType } from "@/content/motion";
import { site } from "@/content/site";
import { useStoredBrief } from "@/hooks/useStoredBrief";
import { cn } from "@/lib/cn";
import { ACCEPT_ATTRIBUTE, MAX_FILES_PER_PROJECT, MAX_UPLOAD_BYTES, formatBytes, resolveVideoType } from "@/lib/storage/config";

type Item = {
  id: string;
  file: File;
  status: "uploading" | "done" | "error";
  progress: number;
  key?: string;
  error?: string;
  abort?: () => void;
};

type Submit = { status: "idle" | "sending" } | { status: "error"; message: string } | { status: "done"; ref: string };

/** PUTs the file to the issued target with progress events (fetch can't report upload progress). */
function putWithProgress(url: string, headers: Record<string, string>, file: File, onProgress: (p: number) => void) {
  const xhr = new XMLHttpRequest();
  const done = new Promise<void>((resolve, reject) => {
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(parseError(xhr.responseText) ?? `Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error — check your connection and retry."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(file);
  });
  return { done, abort: () => xhr.abort() };
}

function parseError(text: string): string | null {
  try {
    return (JSON.parse(text) as { error?: string }).error ?? null;
  } catch {
    return null;
  }
}

export function UploadStudio() {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState(false);
  const [submit, setSubmit] = useState<Submit>({ status: "idle" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const { brief, ready } = useStoredBrief();
  const ids = { email: useId(), name: useId(), title: useId(), notes: useId(), drop: useId() };

  const patch = useCallback((id: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it))), []);

  const upload = useCallback(
    async (item: Item) => {
      patch(item.id, { status: "uploading", progress: 0, error: undefined });
      try {
        const res = await fetch("/api/uploads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName: item.file.name, contentType: item.file.type, size: item.file.size }),
        });
        const data = (await res.json()) as { key?: string; target?: { url: string; headers: Record<string, string> }; error?: string; code?: string };
        if (data.code === "storage_unconfigured") setUnconfigured(true);
        if (!res.ok || !data.key || !data.target) throw new Error(data.error ?? "Couldn't start the upload.");
        const { done, abort } = putWithProgress(data.target.url, data.target.headers, item.file, (progress) => patch(item.id, { progress }));
        patch(item.id, { abort });
        await done;
        patch(item.id, { status: "done", progress: 1, key: data.key, abort: undefined });
      } catch (err) {
        patch(item.id, { status: "error", error: (err as Error).message, abort: undefined });
      }
    },
    [patch],
  );

  function addFiles(files: FileList | File[]) {
    setNotice(null);
    const incoming = Array.from(files);
    const room = MAX_FILES_PER_PROJECT - items.length;
    const rejected: string[] = [];
    const accepted: Item[] = [];
    for (const file of incoming) {
      if (!resolveVideoType(file.name, file.type)) rejected.push(`${file.name} isn’t a supported video format`);
      else if (file.size > MAX_UPLOAD_BYTES) rejected.push(`${file.name} is over ${formatBytes(MAX_UPLOAD_BYTES)}`);
      else if (file.size === 0) rejected.push(`${file.name} is empty`);
      else if (accepted.length >= room) rejected.push(`${file.name} — max ${MAX_FILES_PER_PROJECT} files per project`);
      else accepted.push({ id: crypto.randomUUID(), file, status: "uploading", progress: 0 });
    }
    if (rejected.length) setNotice(rejected.join(". ") + ".");
    if (accepted.length) {
      setItems((list) => [...list, ...accepted]);
      accepted.forEach((it) => void upload(it));
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  function remove(item: Item) {
    item.abort?.();
    setItems((list) => list.filter((it) => it.id !== item.id));
  }

  const uploading = items.some((i) => i.status === "uploading");
  const doneItems = items.filter((i) => i.status === "done");
  const canSubmit = doneItems.length > 0 && !uploading && submit.status !== "sending";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const title = String(form.get("title") ?? "").trim();
    const errors: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email so we can send your edit.";
    if (!title) errors.title = "Give the project a name.";
    if (doneItems.length === 0) errors.files = "Upload at least one video first.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      document.getElementById(errors.email ? ids.email : errors.title ? ids.title : ids.drop)?.focus();
      return;
    }

    setSubmit({ status: "sending" });
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name: String(form.get("name") ?? "").trim() || undefined,
          title,
          deadline: "standard",
          notes: String(form.get("notes") ?? "").trim() || undefined,
          brief,
          files: doneItems.map((i) => ({ key: i.key, name: i.file.name, size: i.file.size })),
        }),
      });
      const data = (await res.json()) as { ref?: string; error?: string };
      if (!res.ok || !data.ref) throw new Error(data.error ?? "We couldn't submit your project.");
      setSubmit({ status: "done", ref: data.ref });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmit({ status: "error", message: (err as Error).message });
    }
  }

  if (submit.status === "done") {
    return (
      <div role="status" className="frame bg-raised p-6 sm:p-10">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h2 className="t-h2 mt-6">Footage received.</h2>
        <p className="t-lead mt-4 max-w-xl">
          Your project reference is <strong className="font-mono text-ink">{submit.ref}</strong>. We’ve logged {doneItems.length} file
          {doneItems.length === 1 ? "" : "s"}
          {brief ? " with your style brief" : ""}. Keep the reference handy if you write to us.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/pricing" size="lg" arrow>
            Make sure you have credits
          </ButtonLink>
          <Button
            size="lg"
            variant="outline"
            onClick={() => {
              setItems([]);
              setSubmit({ status: "idle" });
            }}
          >
            Upload another project
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      <div className="min-w-0 lg:col-span-7">
        {unconfigured && (
          <p role="alert" className="frame mb-6 flex gap-3 bg-surface p-4 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
            <span>
              Online uploads aren’t connected in this environment yet. Send your footage link to{" "}
              <a className="underline underline-offset-2" href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>{" "}
              in the meantime.
            </span>
          </p>
        )}

        {/* Dropzone */}
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
          }}
          onDrop={onDrop}
          className={cn(
            "relative flex min-h-[19rem] flex-col items-center justify-center rounded-[var(--radius-md)] border-2 border-dashed px-6 py-12 text-center transition-colors duration-200",
            dragging ? "border-accent bg-accent/10" : "border-line-strong bg-surface",
          )}
        >
          <span className={cn("flex size-16 items-center justify-center rounded-full transition-transform duration-300", dragging ? "scale-110 bg-accent text-on-accent" : "bg-raised text-ink")}>
            <UploadCloud className="size-7" aria-hidden />
          </span>
          <p className="mt-6 font-display text-2xl font-semibold tracking-[-0.02em]">{dragging ? "Drop to upload" : "Drag and drop your footage"}</p>
          <p className="mt-2 text-sm text-muted">
            MP4, MOV, WebM or MKV · up to {formatBytes(MAX_UPLOAD_BYTES)} each · {MAX_FILES_PER_PROJECT} files max
          </p>
          <Button id={ids.drop} variant="ink" className="mt-6" onClick={() => inputRef.current?.click()} aria-describedby={fieldErrors.files ? `${ids.drop}-err` : undefined}>
            Browse files
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <div aria-live="polite">
          {notice && <p className="mt-3 text-sm text-danger">{notice}</p>}
          {fieldErrors.files && (
            <p id={`${ids.drop}-err`} className="mt-3 text-sm text-danger">
              {fieldErrors.files}
            </p>
          )}
        </div>

        {/* File list */}
        {items.length > 0 && (
          <ul className="mt-6 divide-y divide-line border-y border-line" aria-label="Uploaded files">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-4 py-4">
                <FileVideo className="size-5 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-[0.9375rem] font-medium">{it.file.name}</p>
                    <p className="shrink-0 font-mono text-xs text-muted">
                      {it.status === "uploading" ? `${Math.round(it.progress * 100)}%` : formatBytes(it.file.size)}
                    </p>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={`Upload progress for ${it.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(it.progress * 100)}>
                    <div className={cn("h-full rounded-full transition-[width] duration-200", it.status === "error" ? "bg-danger" : it.status === "done" ? "bg-success" : "bg-accent")} style={{ width: `${Math.max(it.progress, it.status === "error" ? 1 : 0) * 100}%` }} />
                  </div>
                  {it.status === "error" && <p className="mt-1.5 text-xs text-danger">{it.error}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {it.status === "uploading" && <Loader2 className="size-4 animate-spin text-muted" aria-label="Uploading" />}
                  {it.status === "done" && <CheckCircle2 className="size-4 text-success" aria-label="Uploaded" />}
                  {it.status === "error" && (
                    <button type="button" onClick={() => void upload(it)} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface" aria-label={`Retry ${it.file.name}`}>
                      <RotateCcw className="size-4" aria-hidden />
                    </button>
                  )}
                  <button type="button" onClick={() => remove(it)} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface" aria-label={`Remove ${it.file.name}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <BriefCard ready={ready} brief={brief} />

          <fieldset className="mt-8 grid gap-5">
            <legend className="t-label mb-4 text-muted">Project details</legend>
            <Field id={ids.email} label="Email" error={fieldErrors.email}>
              <input id={ids.email} name="email" type="email" autoComplete="email" required className={inputCls(fieldErrors.email)} aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? `${ids.email}-err` : `${ids.email}-hint`} />
              <p id={`${ids.email}-hint`} className="mt-1.5 text-xs text-muted">
                Use the email you bought credits with.
              </p>
            </Field>
            <Field id={ids.name} label="Your name" optional>
              <input id={ids.name} name="name" autoComplete="name" maxLength={120} className={inputCls()} />
            </Field>
            <Field id={ids.title} label="Project name" error={fieldErrors.title}>
              <input id={ids.title} name="title" maxLength={140} required placeholder="e.g. Podcast ep. 12 — 3 shorts" className={inputCls(fieldErrors.title)} aria-invalid={!!fieldErrors.title} aria-describedby={fieldErrors.title ? `${ids.title}-err` : undefined} />
            </Field>
            <Field id={ids.notes} label="Notes" optional>
              <textarea id={ids.notes} name="notes" rows={3} maxLength={2000} placeholder="Timestamps, cuts, references…" className={inputCls()} />
            </Field>
          </fieldset>

          <div className="mt-6" aria-live="polite">
            {submit.status === "error" && (
              <p role="alert" className="mb-3 text-sm text-danger">
                {submit.message}
              </p>
            )}
            <Button type="submit" size="lg" arrow={submit.status !== "sending"} disabled={!canSubmit} className="w-full">
              {submit.status === "sending" ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Submitting…
                </>
              ) : uploading ? (
                "Waiting for uploads…"
              ) : (
                "Submit project"
              )}
            </Button>
            {!doneItems.length && <p className="mt-2 text-center text-xs text-muted">Add footage to enable submission.</p>}
          </div>
        </div>
      </div>
    </form>
  );
}

function inputCls(error?: string) {
  return cn("w-full rounded-[var(--radius-sm)] border bg-raised px-3.5 py-3 text-[0.9375rem] placeholder:text-muted", error ? "border-danger" : "border-line-strong");
}

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function BriefCard({ ready, brief }: { ready: boolean; brief: ReturnType<typeof useStoredBrief>["brief"] }) {
  if (!ready) return <div className="frame h-[8.5rem] animate-pulse bg-surface" aria-hidden />;
  if (!brief) {
    return (
      <div className="frame bg-surface p-5">
        <p className="t-label text-muted">Style brief</p>
        <p className="mt-3 font-medium">No style saved yet.</p>
        <p className="mt-1 text-sm text-muted">Take the two-minute style test so your editor knows exactly what you want — or submit now and describe it in the notes.</p>
        <Link href="/style-lab" className="mt-4 inline-block text-sm font-medium underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Take the style test →
        </Link>
      </div>
    );
  }
  const type = getMotionType(brief.motion.type);
  return (
    <div className="frame bg-surface p-5">
      <div className="flex items-center justify-between">
        <p className="t-label text-muted">Style brief attached</p>
        <Link href="/style-lab" className="text-sm underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Edit
        </Link>
      </div>
      <p className="mt-3 font-medium">
        {captionStyles.find((s) => s.id === brief.captions.style)?.name} captions · {captionAnimations.find((a) => a.id === brief.captions.animation)?.name}
      </p>
      <p className="mt-1 text-sm text-muted">
        {type.code} {type.name} · {brief.motion.elements.length} element{brief.motion.elements.length === 1 ? "" : "s"}
      </p>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full border border-line" aria-hidden>
        {brief.palette.colors.map((c, i) => (
          <span key={i} className="flex-1" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
