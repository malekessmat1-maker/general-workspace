"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { AlertCircle, Check, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/storage/config";
import { clock, upload } from "./engine";
import { say } from "./say";
import { useSay, useTongue } from "./Room";

export type Item = {
  key: string; name: string; size: number; sent: number; state: "waiting" | "sending" | "checking" | "ready" | "failed";
  uploadId?: string; seconds?: number; error?: string;
  /** What stands in the sentence of the error. */
  values?: string[];
  /** Filmed upright. */
  tall?: boolean;
  /** False where nothing can be heard: it may stand beside one that has sound. */
  sound?: boolean;
  /** The file itself is the problem: sending it again would not help. */
  refused?: boolean;
  /** The page was closed or refreshed before it had arrived: only its name is known here, and it has to be chosen again. */
  lost?: boolean;
};

/** The most the editor takes in one file (GENESIS_MAX_UPLOAD_MB and MAX_SOURCE_SECONDS on its side). */
const MOST_BYTES = 2 * 1024 ** 3;
const MOST_MINUTES = 30;

/** How long a chosen video is, read here before anything is sent; null when this browser cannot tell within a moment. */
function lengthOf(file: File): Promise<number | null> {
  return new Promise((done) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const end = (seconds: number | null) => {
      clearTimeout(late);
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      done(seconds);
    };
    const late = setTimeout(() => end(null), 2500);
    video.preload = "metadata";
    video.onloadedmetadata = () => end(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => end(null);
    video.src = url;
  });
}

/** A video that was being sent when the page went away. */
export const lostItem = (f: { name: string; size: number }): Item => ({
  key: `lost:${f.name}:${f.size}`, name: f.name, size: f.size, sent: 0, state: "failed", lost: true,
  error: "This video had not arrived when the page was closed. Choose it again: what was already sent does not have to be sent twice.",
});
/** The file is here again: its line that asked for it goes. */
export const without = (items: Item[], again: { name: string; size: number }[]) => items.filter((i) => !(i.lost && again.some((f) => f.name === i.name && f.size === i.size)));

/** Why a file cannot be used, said before it is sent: nobody should wait for an upload to hear that. */
export async function refusal(file: File, length = lengthOf): Promise<string | null> {
  return (await refused(file, length))?.says ?? null;
}
/** The same with its values apart, for a page in another language. */
export async function refused(file: File, length = lengthOf): Promise<{ says: string; key: string; values: string[] } | null> {
  const no = (key: string, ...values: string[]) => ({ says: say("en", key, ...values), key, values });
  if (file.size > MOST_BYTES) return no("This file is {0}, and the editor takes files of up to 2 GB. Save it smaller, or upload the part you want to use.", formatBytes(file.size));
  const seconds = await length(file);
  if (seconds === null || seconds <= MOST_MINUTES * 60) return null;
  return no("This video is {0} long, and the editor takes videos of up to {1} minutes. Upload the part you want to use, or cut it into two videos.", clock(seconds), String(MOST_MINUTES));
}

/** What is said when nothing can be heard in any of the videos. */
export const NO_SOUND = {
  en: "There is no sound in what you uploaded. Era builds a film from what is said: add a video with sound in which somebody speaks.",
  ar: "مفيش صوت في اللي رفعته. المونتاج بيتعمل من الكلام: ضيف فيديو فيه صوت وحد بيتكلم.",
};
/** Whether there are videos, and not one of them can be heard. */
export const unheard = (items: Pick<Item, "state" | "sound">[]) => {
  const ready = items.filter((i) => i.state === "ready");
  return ready.length > 0 && ready.every((i) => i.sound === false);
};

export function NoSound() {
  const tongue = useTongue();
  return (
    <div role="alert" className="field-error mt-3 grid gap-1" data-testid="no-sound">
      {tongue === "ar" ? null : <p>{NO_SOUND.en}</p>}
      <p lang="ar" dir="rtl">{NO_SOUND.ar}</p>
    </div>
  );
}

/** Uploads files one after the other as soon as they are chosen, so they are ready before the words are typed. */
export function useUploads(initial: Item[] = []) {
  const [items, setItems] = useState<Item[]>(initial);
  const files = useRef(new Map<string, { file: File; stop: AbortController }>());
  const chain = useRef(Promise.resolve());

  const set = useCallback((key: string, change: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i))), []);

  const send = useCallback((key: string) => {
    chain.current = chain.current.then(async () => {
      const f = files.current.get(key);
      if (!f || f.stop.signal.aborted) return;
      const no = await refused(f.file);
      if (f.stop.signal.aborted) return;
      if (no) return set(key, { state: "failed", error: no.key, values: no.values, refused: true });
      set(key, { state: "sending", sent: 0, error: undefined, values: undefined });
      const r = await upload(f.file, (sent) => set(key, { sent, state: sent >= f.file.size ? "checking" : "sending" }), f.stop.signal);
      if (r.ok) set(key, { state: "ready", uploadId: r.data.upload_id, seconds: r.data.seconds, tall: (r.data.height ?? 0) > (r.data.width ?? 0), sound: r.data.sound });
      else if (r.status !== -1) set(key, { state: "failed", error: r.error });
    });
  }, [set]);

  const add = useCallback((list: File[]) => {
    const fresh = list.map((file) => ({ key: crypto.randomUUID(), name: file.name, size: file.size, sent: 0, state: "waiting" as const }));
    fresh.forEach((i, k) => files.current.set(i.key, { file: list[k], stop: new AbortController() }));
    setItems((all) => [...without(all, list), ...fresh]);
    fresh.forEach((i) => send(i.key));
  }, [send]);

  const remove = useCallback((key: string) => {
    files.current.get(key)?.stop.abort();
    files.current.delete(key);
    setItems((all) => all.filter((i) => i.key !== key));
  }, []);

  const retry = useCallback((key: string) => {
    const f = files.current.get(key);
    if (f) files.current.set(key, { file: f.file, stop: new AbortController() });
    send(key);
  }, [send]);

  useEffect(() => {
    const all = files.current;
    return () => all.forEach((f) => f.stop.abort());
  }, []);
  return { items, setItems, add, remove, retry };
}

const never = () => () => {};
/** False in the server's page, true once this page is running. A file chosen before that would be lost without a word. */
const useRunning = () => useSyncExternalStore(never, () => true, () => false);

export function Dropzone({ items, onAdd, onRemove, onRetry, multiple = true, disabled, photos, testid = "file-input" }: {
  items: Item[]; onAdd: (f: File[]) => void; onRemove: (key: string) => void; onRetry: (key: string) => void; multiple?: boolean; disabled?: boolean;
  /** Photos may be chosen here too; the page decides where they go. */
  photos?: boolean; testid?: string;
}) {
  const L = useSay();
  const tongue = useTongue();
  const [over, setOver] = useState(false);
  const full = !multiple && items.length > 0;
  const running = useRunning();
  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length && !disabled && !full) onAdd(multiple ? list : list.slice(0, 1));
  }
  return (
    <div>
      {full ? null : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed px-6 text-center transition-colors focus-within:border-accent",
            items.length ? "py-6" : "py-14",
            over ? "border-accent bg-surface" : "border-line-strong hover:bg-surface",
          )}
        >
          <Upload aria-hidden className="size-6 text-muted" />
          <span className="font-medium">{items.length ? L("Add another video") : multiple ? L("Drop your videos here, or choose them") : L("Drop a video here, or choose it")}</span>
          <span className="text-sm text-muted">{L("MP4, MOV or WebM, with someone speaking, up to {0} minutes and 2 GB each", MOST_MINUTES)}</span>
          <input
            type="file" multiple={multiple} disabled={disabled || !running} accept={`video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm${photos ? ",image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" : ""}`} className="sr-only" data-testid={testid}
            onChange={(e) => {
              const list = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (list.length) onAdd(list);
            }}
          />
        </label>
      )}
      {items.length ? (
        <ul className="mt-3 flex flex-col gap-2" data-testid="uploads">
          {items.map((i) => (
            <li key={i.key} className="frame px-4 py-3" data-state={i.state}>
              <div className="flex items-center gap-3">
                {i.state === "ready" ? <Check aria-hidden className="size-4 shrink-0 text-success" /> : i.state === "failed" ? <AlertCircle aria-hidden className="size-4 shrink-0 text-danger" /> : null}
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{i.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {i.state === "sending" ? L("{0} of {1}", formatBytes(i.sent), formatBytes(i.size))
                    : i.state === "checking" ? L("Checking the file")
                    : i.state === "waiting" ? L("Next")
                    : i.state === "ready" ? (i.seconds ? clock(i.seconds) : formatBytes(i.size)) : ""}
                </span>
                <button type="button" onClick={() => onRemove(i.key)} disabled={disabled} aria-label={L("Remove {0}", i.name)} className="-me-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink">
                  <X aria-hidden className="size-4" />
                </button>
              </div>
              {i.state === "sending" || i.state === "checking" ? (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={L("Uploading {0}", i.name)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((100 * i.sent) / Math.max(1, i.size))}>
                  <div className="h-full bg-accent" style={{ width: `${(100 * i.sent) / Math.max(1, i.size)}%` }} />
                </div>
              ) : null}
              {i.state === "ready" && i.sound === false && !unheard(items) ? (
                <p className="mt-1 text-xs text-muted" data-testid="picture-only">{L("No sound in this one, so the story comes from your other videos. To show it while you talk, add it under “Your own pictures”.")}{tongue === "ar" ? null : <span lang="ar" dir="rtl" className="mt-1 block">من غير صوت، فالقصة هتيجي من الفيديوهات التانية. عشان يظهر وإنت بتتكلم، ضيفه تحت في “Your own pictures”.</span>}</p>
              ) : null}
              {i.state === "failed" ? (
                <p role="alert" className="field-error">
                  {i.values ? L(i.error ?? "", ...i.values) : L(i.error ?? "")}{" "}
                  {i.refused || i.lost ? null : <button type="button" onClick={() => onRetry(i.key)} className="underline underline-offset-4">{L("Try again")}</button>}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {unheard(items) ? <NoSound /> : null}
    </div>
  );
}
