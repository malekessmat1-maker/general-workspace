"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, Lock, MessageSquare, MoreHorizontal } from "lucide-react";

type Row = {
  id: string; title: string; url: string; decision: "open" | "approved" | "changes"; decision_by: string | null; versions: { index: number; label: string }[];
  has_password: boolean; expires_at: string | null; revoked: boolean; allow_download: boolean; mine: boolean; comments: number; open_comments: number; created_at: string;
};

const STATUS: Record<Row["decision"], string> = { open: "In review", approved: "Approved", changes: "Changes requested" };

/** The customer's review links and their team's: status, comments, and the link's settings. */
export function ReviewLinks() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    fetch("/api/review", { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as { links: Row[] }).links : Promise.reject((await r.json().catch(() => ({}))).error)))
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError(typeof e === "string" ? e : "Your review links can’t be loaded right now.");
      });
  }, []);
  useEffect(() => load(), [load]);

  if (rows === null) return <Loader2 className="mt-10 size-5 animate-spin text-muted" aria-label="Loading" />;
  if (error) return <p className="mt-8 text-sm text-danger">{error}</p>;
  if (rows.length === 0)
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
        <p className="font-medium">No review links yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">Render a video, then choose “Share for review”. Clients and teammates can watch, comment on exact frames and approve, with no login.</p>
      </div>
    );
  return (
    <ul className="mt-8 divide-y divide-line rounded-2xl border border-line">
      {rows.map((r) => <LinkRow key={r.id} row={r} onChanged={load} />)}
    </ul>
  );
}

function LinkRow({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function patch(body: Record<string, unknown>, done?: string) {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/review/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    const d = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
    if (!res?.ok) return setMessage(d?.error ?? "That didn’t work.");
    if (done) setMessage(done);
    onChanged();
  }
  async function remove() {
    if (!confirm(`Delete “${row.title}”? The link stops working and its comments and video copies are deleted.`)) return;
    setBusy(true);
    await fetch(`/api/review/${row.id}`, { method: "DELETE" }).catch(() => null);
    onChanged();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(row.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium">{row.title}</span>
          {row.has_password && <Lock className="size-3.5 text-muted" aria-label="Password protected" />}
          {!row.mine && <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-muted">Team</span>}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span className={row.revoked ? "text-danger" : ""}>{row.revoked ? "Turned off" : STATUS[row.decision]}{row.decision !== "open" && row.decision_by ? ` · ${row.decision_by}` : ""}</span>
          <span>{row.versions.length} version{row.versions.length === 1 ? "" : "s"}</span>
          <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" aria-hidden /> {row.open_comments} open of {row.comments}</span>
          {row.expires_at && <span>until {new Date(row.expires_at).toLocaleDateString([], { dateStyle: "medium" })}</span>}
        </p>
        {message && <p className="mt-1 text-sm text-ink-2" role="status">{message}</p>}
      </div>
      <div className="relative flex items-center gap-2">
        <button type="button" onClick={() => void copy()} disabled={row.revoked} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-sm disabled:opacity-50">
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy link"}
        </button>
        <a href={row.url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-sm text-bg"><ExternalLink className="size-4" aria-hidden /> Open</a>
        <button type="button" aria-label="More" aria-expanded={menu} onClick={() => setMenu(!menu)} className="grid size-9 place-items-center rounded-full hover:bg-surface">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}
        </button>
        {menu && (
          <div role="menu" className="absolute end-0 top-11 z-20 w-60 overflow-hidden rounded-xl border border-line bg-bg py-1 shadow-lg" onClick={() => setMenu(false)}>
            <MenuItem onClick={() => { const t = prompt("New title", row.title); if (t && t.trim()) void patch({ title: t.trim() }); }}>Rename</MenuItem>
            <MenuItem onClick={() => { const p = prompt(row.has_password ? "New password (leave empty to remove it)" : "Password (at least 4 characters)"); if (p === null) return; if (p === "") void patch({ password: null }, "Password removed."); else if (p.length >= 4) void patch({ password: p }, "Password set."); }}>
              {row.has_password ? "Change or remove password" : "Add a password"}
            </MenuItem>
            <MenuItem onClick={() => void patch({ expiresInDays: row.expires_at ? null : 30 }, row.expires_at ? "The link no longer expires." : "The link now works for 30 days.")}>
              {row.expires_at ? "Remove expiry" : "Expire in 30 days"}
            </MenuItem>
            <MenuItem onClick={() => void patch({ allowDownload: !row.allow_download })}>{row.allow_download ? "Turn off downloads" : "Allow downloads"}</MenuItem>
            <MenuItem onClick={() => void patch({ newLink: true }, "New link made. The old one no longer works.")}>Replace the link</MenuItem>
            <MenuItem onClick={() => void patch({ revoked: !row.revoked })}>{row.revoked ? "Turn the link back on" : "Turn the link off"}</MenuItem>
            <MenuItem danger onClick={() => void remove()}>Delete</MenuItem>
          </div>
        )}
      </div>
    </li>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`block w-full px-4 py-2.5 text-start text-sm hover:bg-surface ${danger ? "text-danger" : ""}`}>{children}</button>
  );
}
