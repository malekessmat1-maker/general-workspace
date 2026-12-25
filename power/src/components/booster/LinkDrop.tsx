"use client";

import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { linkHost } from "@/lib/styleOptions";
import { useApi } from "@/components/portal/useApi";

/** "File too big?" — send a Dropbox / Google Drive / WeTransfer link instead. */
export function LinkDrop({ projectId }: { projectId: string }) {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const { call, busy, error } = useApi();
  const host = url ? linkHost(url) : null;
  const valid = /^https?:\/\/\S+\.\S+/i.test(url.trim());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const ok = await call(`/api/projects/${projectId}/links`, "POST", { url: url.trim(), title: note.trim() || undefined, folder: "Links" });
    if (ok) {
      setSent(host ?? "Link");
      setUrl("");
      setNote("");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <div className="relative">
        <Link2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
        <input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setSent(null);
          }}
          inputMode="url"
          placeholder="Paste a Dropbox, Google Drive or WeTransfer link"
          aria-label="Link to your files"
          className="h-12 w-full rounded-full border border-line bg-paper pl-11 pr-28 text-[13.5px] outline-none focus:border-ink/30"
        />
        {host && <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white">{host}</span>}
      </div>
      <div className="flex gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="What's in it? (optional)"
          aria-label="Description"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-[13px] outline-none focus:border-ink/30"
        />
        <button type="submit" disabled={!valid || busy} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white disabled:opacity-35">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send link"}
        </button>
      </div>
      {url && valid && !host && <p className="text-[12px] text-stone">We'll accept any link — just make sure sharing is set to “anyone with the link”.</p>}
      {error && (
        <p role="alert" className="text-[12.5px] text-crimson">
          {error}
        </p>
      )}
      {sent && <p className="text-[12.5px] text-[#17663a]">{sent} link sent — the POWER team has been notified.</p>}
    </form>
  );
}
