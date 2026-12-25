"use client";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, X, RotateCcw, Check, AlertTriangle, FileVideo, Loader2 } from "lucide-react";
import { ACCEPT_ATTR, DEFAULT_MAX_GB, formatBytes, validateFile } from "@/lib/uploads";

type Status = "validating" | "queued" | "uploading" | "finishing" | "done" | "error";

interface Item {
  key: string;
  file: File;
  folder: string;
  status: Status;
  loaded: number;
  error?: string;
  assetId?: string;
  partUrls?: string[];
  partSize?: number;
  mode?: "s3" | "local" | "r2";
  doneParts: Map<number, string>;
  xhrs: Set<XMLHttpRequest>;
  canceled?: boolean;
}

const CONCURRENCY = 3;
const MAX_TRIES = 4;

function putPart(item: Item, url: string, blob: Blob, onProgress: (n: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    item.xhrs.add(xhr);
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => {
      item.xhrs.delete(xhr);
      if (xhr.status >= 200 && xhr.status < 300) {
        if (item.mode === "s3") {
          const etag = xhr.getResponseHeader("ETag");
          if (!etag) return reject(new Error("Storage didn't return an ETag (check bucket CORS ExposeHeaders)."));
          resolve(etag);
        } else {
          try {
            resolve(JSON.parse(xhr.responseText).etag);
          } catch {
            reject(new Error("Bad response from server"));
          }
        }
      } else {
        let msg = `Part upload failed (HTTP ${xhr.status})`;
        try {
          msg = JSON.parse(xhr.responseText).error || msg;
        } catch {}
        reject(Object.assign(new Error(msg), { fatal: xhr.status === 401 || xhr.status === 403 || xhr.status === 409 }));
      }
    };
    xhr.onerror = () => {
      item.xhrs.delete(xhr);
      reject(new Error("Network error"));
    };
    xhr.onabort = () => {
      item.xhrs.delete(xhr);
      reject(Object.assign(new Error("Canceled"), { fatal: true }));
    };
    xhr.send(blob);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Uploader({
  projectId,
  folders,
  deliverableId,
  maxGb = DEFAULT_MAX_GB,
  label = "Drop footage, audio, images or PDFs",
  compact,
  fixedFolder,
  accept = ACCEPT_ATTR,
  completed,
  hint,
  onUploaded,
}: {
  projectId: string;
  folders: string[];
  deliverableId?: string;
  maxGb?: number;
  label?: string;
  compact?: boolean;
  /** Upload into this folder and hide the folder picker. */
  fixedFolder?: string;
  accept?: string;
  /** Staff: each file becomes a COMPLETED video for the client, released on upload. */
  completed?: boolean;
  hint?: string;
  onUploaded?: () => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const [folder, setFolder] = useState(folders[0] ?? "General");
  const [newFolder, setNewFolder] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const maxBytes = maxGb * 1024 ** 3;

  // Items are mutable records (they own XHRs and part state); mutate, then re-render.
  const update = useCallback((item: Item, patch: Partial<Item>) => {
    Object.assign(item, patch);
    setItems((list) => [...list]);
  }, []);

  const run = useCallback(
    async (item: Item) => {
      item.canceled = false;
      update(item, { status: "uploading", error: undefined });
      try {
        if (!item.assetId) {
          const res = await fetch("/api/uploads", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              projectId,
              filename: item.file.name,
              mime: item.file.type,
              size: item.file.size,
              folder: item.folder,
              deliverableId,
              completed: completed ? { title: item.file.name.replace(/\.[^.]+$/, "").slice(0, 200) || "Completed video" } : undefined,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw Object.assign(new Error(data.error || "Couldn't start upload"), { fatal: true });
          Object.assign(item, { assetId: data.assetId, partUrls: data.partUrls, partSize: data.partSize, mode: data.mode });
        }
        const { partUrls = [], partSize = 1 } = item;
        const inflight = new Map<number, number>();
        const doneBytes = () => {
          let n = 0;
          item.doneParts.forEach((_, p) => (n += Math.min(partSize, item.file.size - (p - 1) * partSize)));
          inflight.forEach((v) => (n += v));
          return n;
        };
        const pending = partUrls.map((_, i) => i + 1).filter((p) => !item.doneParts.has(p));
        let firstError: Error | null = null;

        const worker = async () => {
          while (pending.length && !firstError && !item.canceled) {
            const p = pending.shift()!;
            const blob = item.file.slice((p - 1) * partSize, Math.min(item.file.size, p * partSize));
            for (let attempt = 1; ; attempt++) {
              try {
                const etag = await putPart(item, partUrls[p - 1], blob, (n) => {
                  inflight.set(p, n);
                  update(item, { loaded: doneBytes() });
                });
                inflight.delete(p);
                item.doneParts.set(p, etag);
                update(item, { loaded: doneBytes() });
                break;
              } catch (e) {
                inflight.delete(p);
                const err = e as Error & { fatal?: boolean };
                if (err.fatal || attempt >= MAX_TRIES || item.canceled) {
                  firstError = err;
                  return;
                }
                await sleep(1000 * 2 ** (attempt - 1));
              }
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length || 1) }, worker));
        if (item.canceled) return;
        if (firstError) throw firstError;

        update(item, { status: "finishing" });
        const res = await fetch(`/api/uploads/${item.assetId}/complete`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ parts: [...item.doneParts].map(([partNumber, etag]) => ({ partNumber, etag })) }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Couldn't finalize upload");
        update(item, { status: "done", loaded: item.file.size });
        onUploaded?.();
        router.refresh();
      } catch (e) {
        if (item.canceled) return;
        update(item, { status: "error", error: (e as Error).message });
      }
    },
    [projectId, deliverableId, completed, onUploaded, router, update],
  );

  const addFiles = (files: FileList | File[]) => {
    const target = fixedFolder ?? (newFolder.trim() || folder).slice(0, 60);
    const next: Item[] = [];
    for (const file of Array.from(files)) {
      const err = validateFile(file.name, file.type, file.size, maxBytes);
      const item: Item = {
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        folder: target,
        status: err ? "error" : "queued",
        loaded: 0,
        error: err ?? undefined,
        doneParts: new Map(),
        xhrs: new Set(),
      };
      next.push(item);
    }
    setItems((l) => [...next, ...l]);
    next.filter((i) => i.status === "queued").forEach((i) => run(i));
  };

  const cancel = async (item: Item) => {
    item.canceled = true;
    item.xhrs.forEach((x) => x.abort());
    if (item.assetId && item.status !== "done") await fetch(`/api/uploads/${item.assetId}/abort`, { method: "POST" }).catch(() => null);
    setItems((l) => l.filter((i) => i.key !== item.key));
  };

  const allFolders = Array.from(new Set([...folders, "General", "Footage", "References"]));

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label={`${label}. Or press Enter to choose files.`}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className={`group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[22px] border-2 border-dashed text-center transition-all duration-300 ${
          compact ? "px-4 py-6" : "px-6 py-10"
        } ${drag ? "scale-[1.01] border-crimson bg-crimson/5" : "border-line bg-paper hover:border-ink/30 hover:bg-white"}`}
      >
        <div className={`mb-3 grid h-12 w-12 place-items-center rounded-2xl transition ${drag ? "bg-crimson text-white" : "bg-white text-ink hairline group-hover:-translate-y-0.5"}`}>
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="text-[14px] font-medium">{drag ? "Release to upload" : label}</p>
        <p className="mt-1 text-[12px] text-stone">
          {hint ?? <>Click or drag & drop · up to {maxGb} GB per file · resumable chunked upload</>}
        </p>
        <input ref={inputRef} type="file" multiple accept={accept} className="sr-only" onChange={(e) => e.target.files && (addFiles(e.target.files), (e.target.value = ""))} />
      </div>

      {!deliverableId && !fixedFolder && !completed && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-stone">Upload into</span>
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className="h-8 rounded-full border border-line bg-white px-3" aria-label="Destination folder">
            {allFolders.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <span className="text-stone">or new folder</span>
          <input
            value={newFolder}
            onChange={(e) => setNewFolder(e.target.value)}
            placeholder="e.g. Episode 04"
            maxLength={60}
            className="h-8 w-36 rounded-full border border-line bg-white px-3"
            aria-label="New folder name"
          />
        </div>
      )}

      {items.length > 0 && (
        <ul className="mt-4 space-y-2" aria-live="polite">
          {items.map((it) => {
            const pct = it.file.size ? Math.round((it.loaded / it.file.size) * 100) : 0;
            return (
              <li key={it.key} className="rounded-2xl bg-white p-3 hairline">
                <div className="flex items-center gap-3">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${it.status === "error" ? "bg-[#fde7ea] text-crimson" : it.status === "done" ? "bg-[#e7f4ec] text-[#17663a]" : "bg-mist text-ink"}`}>
                    {it.status === "done" ? <Check className="h-4 w-4" /> : it.status === "error" ? <AlertTriangle className="h-4 w-4" /> : it.status === "finishing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileVideo className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-[13px] font-medium">{it.file.name}</p>
                      <span className="shrink-0 font-mono text-[11px] text-stone">
                        {it.status === "done" ? "Uploaded" : it.status === "finishing" ? "Finalizing…" : it.status === "error" ? "Failed" : `${pct}%`} · {formatBytes(it.file.size)}
                      </span>
                    </div>
                    {it.status !== "error" ? (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist">
                        <div className={`h-full rounded-full transition-[width] duration-300 ${it.status === "done" ? "bg-[#1f8a4c]" : "bg-crimson"}`} style={{ width: `${it.status === "done" ? 100 : pct}%` }} />
                      </div>
                    ) : (
                      <p className="mt-1 text-[12px] text-crimson" role="alert">
                        {it.error}
                        {it.doneParts.size > 0 && <span className="text-stone"> · {it.doneParts.size} part(s) kept — retry resumes</span>}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {it.status === "error" && it.file.size > 0 && !it.error?.includes("supported") && !it.error?.includes("limit") && !it.error?.includes("doesn't match") && (
                      <button type="button" onClick={() => run(it)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-mist" aria-label={`Retry ${it.file.name}`}>
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {it.status !== "done" && it.status !== "finishing" && (
                      <button type="button" onClick={() => cancel(it)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-mist" aria-label={`Cancel ${it.file.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
