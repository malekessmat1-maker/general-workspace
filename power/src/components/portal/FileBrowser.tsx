"use client";
import { useMemo, useState } from "react";
import { Download, Folder, Link2, Trash2, FileVideo, FileImage, FileText, FileAudio, Loader2 } from "lucide-react";
import { formatBytes, extOf } from "@/lib/uploads";
import { useApi } from "./useApi";

export interface FileRow {
  id: string;
  kind: string;
  filename: string;
  size_bytes: string | number | null;
  folder: string;
  status: string;
  url: string | null;
  created_at: string;
  canDelete: boolean;
}

function Icon({ f }: { f: FileRow }) {
  if (f.kind === "link") return <Link2 className="h-4 w-4" />;
  const e = extOf(f.filename);
  if (["mp4", "mov", "m4v", "webm", "mkv", "avi", "mxf"].includes(e)) return <FileVideo className="h-4 w-4" />;
  if (["mp3", "wav", "m4a", "aac", "flac"].includes(e)) return <FileAudio className="h-4 w-4" />;
  if (e === "pdf") return <FileText className="h-4 w-4" />;
  return <FileImage className="h-4 w-4" />;
}

export function FileBrowser({ files, folders }: { files: FileRow[]; folders: string[] }) {
  const [active, setActive] = useState<string>("All");
  const { call, busy, error } = useApi();
  const [pending, setPending] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    files.forEach((f) => m.set(f.folder, (m.get(f.folder) ?? 0) + 1));
    return m;
  }, [files]);
  const shown = active === "All" ? files : files.filter((f) => f.folder === active);

  if (!files.length) return <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-stone">No files yet. Your uploads and reference links will appear here.</p>;

  return (
    <div>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Folders">
        {["All", ...folders].map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={active === f}
            onClick={() => setActive(f)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition ${active === f ? "bg-ink text-white" : "bg-paper text-char hover:bg-mist"}`}
          >
            <Folder className="h-3 w-3" /> {f} <span className="font-mono opacity-60">{f === "All" ? files.length : counts.get(f) ?? 0}</span>
          </button>
        ))}
      </div>
      {error && <p className="mb-2 text-[12px] text-crimson" role="alert">{error}</p>}
      <ul className="divide-y divide-line/70">
        {shown.map((f) => (
          <li key={f.id} className="flex items-center gap-3 py-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-paper text-char"><Icon f={f} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{f.filename}</p>
              <p className="text-[11px] text-stone">
                {f.kind === "link" ? "Reference link" : formatBytes(Number(f.size_bytes))} ·{" "}
                {f.status === "uploading" ? <span className="text-[#8a5a00]">Upload incomplete</span> : f.status === "failed" ? <span className="text-crimson">Failed</span> : new Date(f.created_at).toLocaleDateString()}
              </p>
            </div>
            <select
              aria-label={`Move ${f.filename} to folder`}
              value={f.folder}
              disabled={busy}
              onChange={async (e) => {
                const v = e.target.value === "__new" ? prompt("New folder name")?.trim().slice(0, 60) : e.target.value;
                if (v) await call(`/api/assets/${f.id}`, "PATCH", { folder: v });
              }}
              className="hidden h-8 max-w-[130px] rounded-full border border-line bg-white px-2 text-[12px] sm:block"
            >
              {Array.from(new Set([...folders, f.folder])).map((x) => (
                <option key={x}>{x}</option>
              ))}
              <option value="__new">+ New folder…</option>
            </select>
            {f.status === "ready" && (
              <a href={f.kind === "link" ? f.url ?? "#" : `/api/assets/${f.id}/download`} target={f.kind === "link" ? "_blank" : undefined} rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-full hover:bg-mist" aria-label={`Open ${f.filename}`}>
                <Download className="h-3.5 w-3.5" />
              </a>
            )}
            {f.canDelete && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(`Remove ${f.filename}?`)) return;
                  setPending(f.id);
                  await call(`/api/assets/${f.id}`, "DELETE");
                  setPending(null);
                }}
                className="grid h-8 w-8 place-items-center rounded-full text-stone hover:bg-mist hover:text-crimson"
                aria-label={`Remove ${f.filename}`}
              >
                {pending === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
