"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { AlertCircle, Check, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/storage/config";
import { clock, upload } from "./engine";

export type Item = {
  key: string; name: string; size: number; sent: number; state: "waiting" | "sending" | "checking" | "ready" | "failed";
  uploadId?: string; seconds?: number; error?: string;
};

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
      set(key, { state: "sending", sent: 0, error: undefined });
      const r = await upload(f.file, (sent) => set(key, { sent, state: sent >= f.file.size ? "checking" : "sending" }), f.stop.signal);
      if (r.ok) set(key, { state: "ready", uploadId: r.data.upload_id, seconds: r.data.seconds });
      else if (r.status !== -1) set(key, { state: "failed", error: r.error });
    });
  }, [set]);

  const add = useCallback((list: File[]) => {
    const fresh = list.map((file) => ({ key: crypto.randomUUID(), name: file.name, size: file.size, sent: 0, state: "waiting" as const }));
    fresh.forEach((i, k) => files.current.set(i.key, { file: list[k], stop: new AbortController() }));
    setItems((all) => [...all, ...fresh]);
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
          <span className="font-medium">{items.length ? "Add another video" : multiple ? "Drop your videos here, or choose them" : "Drop a video here, or choose it"}</span>
          <span className="text-sm text-muted">MP4, MOV or WebM, with someone speaking</span>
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
                  {i.state === "sending" ? `${formatBytes(i.sent)} of ${formatBytes(i.size)}`
                    : i.state === "checking" ? "Checking the file"
                    : i.state === "waiting" ? "Next"
                    : i.state === "ready" ? (i.seconds ? clock(i.seconds) : formatBytes(i.size)) : ""}
                </span>
                <button type="button" onClick={() => onRemove(i.key)} disabled={disabled} aria-label={`Remove ${i.name}`} className="-me-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink">
                  <X aria-hidden className="size-4" />
                </button>
              </div>
              {i.state === "sending" || i.state === "checking" ? (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={`Uploading ${i.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((100 * i.sent) / Math.max(1, i.size))}>
                  <div className="h-full bg-accent" style={{ width: `${(100 * i.sent) / Math.max(1, i.size)}%` }} />
                </div>
              ) : null}
              {i.state === "failed" ? (
                <p role="alert" className="field-error">
                  {i.error}{" "}
                  <button type="button" onClick={() => onRetry(i.key)} className="underline underline-offset-4">Try again</button>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
