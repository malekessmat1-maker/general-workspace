"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Download, MessageSquare, MoreHorizontal, Pencil, Trash2, Type } from "lucide-react";
import { cn } from "@/lib/cn";

type Props = {
  projectRef: string;
  title: string;
  prompt: string;
  /** Where to continue the conversation (chat for generated videos, project page otherwise). */
  openHref: string;
  /** Latest finished file, if any. */
  downloadHref: string | null;
  /** True only for projects our team hasn't started (manual queue). */
  promptEditable: boolean;
  deletable: boolean;
  deleteBlockedReason?: string;
};

/** Per-project actions in My projects: open, download, rename, edit the brief, delete. */
export function ProjectActions(p: Props) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<"rename" | "prompt" | "delete" | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  function start(next: "rename" | "prompt" | "delete") {
    setMenu(false);
    setError(null);
    setValue(next === "rename" ? p.title : next === "prompt" ? p.prompt : "");
    setMode(next);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${p.projectRef}`, {
        method: mode === "delete" ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: mode === "delete" ? undefined : JSON.stringify(mode === "rename" ? { title: value } : { prompt: value }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setError(data.error ?? "Something went wrong.");
      setMode(null);
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const item = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-40";
  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-2">
        <Link href={p.openHref} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-sm hover:border-ink">
          <MessageSquare className="size-4" aria-hidden /> Open
        </Link>
        {p.downloadHref && (
          <a href={p.downloadHref} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-sm text-bg">
            <Download className="size-4" aria-hidden /> Download
          </a>
        )}
        <div ref={menuRef} className="relative">
          <button type="button" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} aria-label={`More actions for ${p.title}`} className="flex size-9 items-center justify-center rounded-full border border-line hover:border-line-strong">
            <MoreHorizontal className="size-4" aria-hidden />
          </button>
          {menu && (
            <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-20 w-56 rounded-xl border border-line-strong bg-raised p-1.5 shadow-xl">
              <button role="menuitem" type="button" className={item} onClick={() => start("rename")}><Type className="size-4" aria-hidden /> Rename</button>
              {p.promptEditable ? (
                <button role="menuitem" type="button" className={item} onClick={() => start("prompt")}><Pencil className="size-4" aria-hidden /> Edit prompt</button>
              ) : (
                <Link role="menuitem" href={p.openHref} className={item}><Pencil className="size-4" aria-hidden /> Request changes</Link>
              )}
              <button role="menuitem" type="button" className={cn(item, "text-danger")} disabled={!p.deletable} title={p.deletable ? undefined : p.deleteBlockedReason} onClick={() => start("delete")}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </button>
              {!p.deletable && p.deleteBlockedReason && <p className="px-3 pb-1 text-xs text-muted">{p.deleteBlockedReason}</p>}
            </div>
          )}
        </div>
      </div>

      {mode && (
        <form
          className="mt-4 rounded-xl border border-line-strong bg-surface p-4 text-left"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {mode === "delete" ? (
            <p className="text-sm">Delete <strong>{p.title}</strong>? Its videos and uploaded files are removed for good. Credits already used aren’t returned.</p>
          ) : (
            <label className="block text-sm font-medium">
              {mode === "rename" ? "Project name" : "Prompt"}
              {mode === "rename" ? (
                <input value={value} maxLength={140} onChange={(e) => setValue(e.target.value)} autoFocus className="mt-2 block h-10 w-full rounded-lg border border-line-strong bg-raised px-3 font-normal outline-none focus:border-[var(--focus)]" />
              ) : (
                <textarea value={value} rows={4} maxLength={4000} onChange={(e) => setValue(e.target.value)} autoFocus className="mt-2 block w-full rounded-lg border border-line-strong bg-raised px-3 py-2 font-normal outline-none focus:border-[var(--focus)]" />
              )}
            </label>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setMode(null)} className="h-9 rounded-full px-4 text-sm hover:bg-raised">Cancel</button>
            <button type="submit" disabled={busy} className={cn("h-9 rounded-full px-4 text-sm font-medium disabled:opacity-50", mode === "delete" ? "bg-danger text-white" : "bg-ink text-bg")}>
              {busy ? "Saving…" : mode === "delete" ? "Delete project" : "Save"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
