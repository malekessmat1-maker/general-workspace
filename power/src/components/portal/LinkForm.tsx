"use client";
import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { useApi } from "./useApi";

export function LinkForm({ projectId }: { projectId: string }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const { call, busy, error } = useApi();
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call(`/api/projects/${projectId}/links`, "POST", { url, title: title || undefined })) {
          setUrl("");
          setTitle("");
        }
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" required placeholder="https://youtube.com/watch?v=…" aria-label="Reference video link" className="h-10 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-[13px] outline-none focus:border-ink focus:bg-white" />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What to take from it (optional)" aria-label="Link note" maxLength={200} className="h-10 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-[13px] outline-none focus:border-ink focus:bg-white" />
        <button disabled={busy} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[12px] font-medium text-white disabled:opacity-50">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Add link
        </button>
      </div>
      {error && <p className="text-[12px] text-crimson" role="alert">{error}</p>}
    </form>
  );
}
