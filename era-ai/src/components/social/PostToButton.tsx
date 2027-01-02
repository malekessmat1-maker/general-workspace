"use client";

import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import { connectHref, useSocial } from "./useSocial";
import { humanError } from "@/lib/ui/human-error";

/** "Post to…" under a finished video: title, caption, hashtags, privacy (private by default) and an optional time. */
export function PostToButton({ renderId }: { renderId: string }) {
  const { state } = useSocial();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [privacy, setPrivacy] = useState("");
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; url?: string | null; error?: boolean } | null>(null);

  if (!state) return null;
  const postable = state.platforms.filter((p) => p.can.post);
  if (!postable.length) return null;
  const connected = postable.filter((p) => state.accounts.some((a) => a.platform === p.id));
  const def = connected.find((p) => p.id === platform) ?? connected[0];

  async function send() {
    if (!def) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/social/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: def.id, renderId, title: title.trim() || "New video", description, hashtags: tags.split(/[\s,]+/).filter(Boolean),
          privacy: privacy || def.privacy[0]?.id, publishAt: when ? new Date(when).toISOString() : null,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { status?: string; url?: string | null; error?: string };
      if (!res.ok) throw new Error(d.error ?? "Couldn’t post. Try again.");
      const text = d.status === "scheduled" ? "Scheduled. Era will post it at that time." : d.status === "processing" ? `Sent. ${def.name} is processing it and Era will publish it in a few minutes.` : d.status === "sent" ? `Sent to ${def.name}.` : `Posted to ${def.name}.`;
      setResult({ text, url: d.url });
    } catch (e) {
      setResult({ text: humanError(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="contents">
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-4 text-sm">
        <Send className="size-4" aria-hidden /> Post to…
      </button>
      {open && (
        <div className="mt-2 w-full rounded-[var(--radius-md)] border border-line bg-surface p-4">
          {!connected.length ? (
            <p className="text-sm text-ink-2">
              Connect an account first:{" "}
              {postable.map((p, i) => (
                <span key={p.id}>{i ? ", " : ""}<a className="underline underline-offset-2" href={connectHref(p.id, "/settings?tab=accounts")}>{p.name}</a></span>
              ))}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-muted">Where
                <select value={def?.id} onChange={(e) => { setPlatform(e.target.value); setPrivacy(""); }} className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-sm text-ink">
                  {connected.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="text-xs text-muted">Who can see it
                <select value={privacy || def?.privacy[0]?.id} onChange={(e) => setPrivacy(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-sm text-ink">
                  {def?.privacy.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </label>
              <label className="text-xs text-muted sm:col-span-2">Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-sm text-ink" />
              </label>
              <label className="text-xs text-muted sm:col-span-2">Description
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3} className="mt-1 w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink" />
              </label>
              <label className="text-xs text-muted">Hashtags
                <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="#editing #creator" className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-sm text-ink" />
              </label>
              <label className="text-xs text-muted">Post at (optional)
                <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-sm text-ink" />
              </label>
              {def?.id === "tiktok" && <p className="text-xs text-muted sm:col-span-2">Until TikTok approves Era’s app, TikTok posts can only be “Only me”.</p>}
              <div className="flex items-center gap-3 sm:col-span-2">
                <button type="button" onClick={() => void send()} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-bg disabled:opacity-60">
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} {when ? "Schedule" : "Post"}
                </button>
                {result && (
                  <p className={`text-sm ${result.error ? "text-danger" : "text-ink-2"}`} role="status">
                    {result.text} {result.url && <a className="underline underline-offset-2" href={result.url} target="_blank" rel="noreferrer">Open</a>}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
