"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Share2, X } from "lucide-react";

type LinkRow = { id: string; title: string; url: string; versions: { index: number }[]; revoked: boolean; mine: boolean };
type TeamInfo = { current: { id: string; name: string; role: string } | null };

/**
 * Under a finished video: share it for review (a link that needs no login, with optional password and expiry), or add it
 * as the next version of a review already shared. Video copies for review stay until the link is deleted.
 */
export function ShareForReview({ renderId, defaultTitle }: { renderId: string; defaultTitle?: string }) {
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [team, setTeam] = useState<TeamInfo["current"]>(null);
  const [target, setTarget] = useState<"new" | string>("new");
  const [title, setTitle] = useState(defaultTitle ?? "");
  const [password, setPassword] = useState("");
  const [days, setDays] = useState<number | null>(null);
  const [download, setDownload] = useState(false);
  const [toTeam, setToTeam] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || links) return;
    fetch("/api/review", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { links: [] })).then((d: { links: LinkRow[] }) => setLinks(d.links.filter((l) => !l.revoked))).catch(() => setLinks([]));
    fetch("/api/teams", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { current: null })).then((d: TeamInfo) => {
      if (d.current && d.current.role !== "reviewer") setTeam(d.current);
    }).catch(() => undefined);
  }, [open, links]);

  async function share() {
    setBusy(true);
    setError(null);
    const res = target === "new"
      ? await fetch("/api/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ renderId, title, password: password || null, expiresInDays: days, allowDownload: download, workspaceId: toTeam && team ? team.id : null }),
      }).catch(() => null)
      : await fetch(`/api/review/${target}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ renderId }) }).catch(() => null);
    setBusy(false);
    const d = (await res?.json().catch(() => ({}))) as { url?: string; error?: string } | undefined;
    if (!res?.ok) return setError(d?.error ?? "That didn’t work. Try again.");
    setUrl(target === "new" ? d?.url ?? null : links?.find((l) => l.id === target)?.url ?? null);
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-medium hover:border-ink">
        <Share2 className="size-4" aria-hidden /> Share for review
      </button>
    );

  return (
    <div className="w-full basis-full rounded-2xl border border-line bg-bg p-4">
      <div className="flex items-center gap-2">
        <p className="font-medium">Share for review</p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="ms-auto grid size-8 place-items-center rounded-full hover:bg-surface"><X className="size-4" /></button>
      </div>
      {url ? (
        <div className="mt-3">
          <p className="text-sm text-muted">Anyone with this link can watch, comment on frames and approve. No login needed.</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={url} className="h-10 min-w-0 flex-1 rounded-full border border-line-strong bg-surface px-4 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={() => void copy()} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm text-bg">
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <a href="/reviews" className="mt-2 inline-block text-sm underline underline-offset-2">Manage your review links</a>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {links && links.length > 0 && (
            <label className="text-sm sm:col-span-2">
              <span className="font-medium">Share as</span>
              <select value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-surface px-3">
                <option value="new">A new review link</option>
                {links.map((l) => <option key={l.id} value={l.id}>Version {l.versions.length + 1} of “{l.title}”</option>)}
              </select>
            </label>
          )}
          {target === "new" && (
            <>
              <label className="text-sm sm:col-span-2">
                <span className="font-medium">Title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Spring launch — cut 1" className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-surface px-3" />
              </label>
              <label className="text-sm">
                <span className="font-medium">Password</span> <span className="text-muted">(optional)</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={4} maxLength={200} autoComplete="new-password" className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-surface px-3" />
              </label>
              <label className="text-sm">
                <span className="font-medium">Link works for</span>
                <select value={days ?? ""} onChange={(e) => setDays(e.target.value ? Number(e.target.value) : null)} className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-surface px-3">
                  <option value="">Until you turn it off</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="90">90 days</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={download} onChange={(e) => setDownload(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Let reviewers download the video
              </label>
              {team && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={toTeam} onChange={(e) => setToTeam(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Share with {team.name}
                </label>
              )}
            </>
          )}
          <div className="flex items-center gap-2 sm:col-span-2">
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <button type="button" onClick={() => void share()} disabled={busy || (target === "new" && password.length > 0 && password.length < 4)}
              className="ms-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-sm font-medium text-on-accent disabled:opacity-50">
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {target === "new" ? "Create link" : "Add version"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
