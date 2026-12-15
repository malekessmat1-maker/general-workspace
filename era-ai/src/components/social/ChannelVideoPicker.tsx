"use client";

import { Download, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { connectHref, useSocial, type SocialPlatform } from "./useSocial";
import { humanError } from "@/lib/ui/human-error";

type Video = { id: string; title: string; thumbnail: string | null; duration: number | null; link: string | null; importable: boolean; kind: string };

const fmt = (s: number | null) => (s === null ? "" : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

/**
 * Picks videos from a connected account. Where the platform's API hands over the file (Instagram), Era imports it and
 * calls onKeys with upload keys. Where it doesn't (YouTube, TikTok, Twitch), it lists the videos with a link to download
 * each from the platform, then the customer drops the file in as usual. Hidden when nothing is connected or offered.
 */
export function ChannelVideoPicker({ onKeys, max = 20, kinds, returnTo, label = "From your channel" }: {
  onKeys?: (keys: string[]) => void;
  max?: number;
  kinds?: string[];
  returnTo: string;
  label?: string;
}) {
  const { state } = useSocial();
  const [open, setOpen] = useState<SocialPlatform["id"] | null>(null);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the list when another platform is opened
    setVideos(null);
    setPicked([]);
    setMsg(null);
    fetch(`/api/social/${open}/videos`, { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as { videos?: Video[]; error?: string };
        if (!r.ok) throw new Error(d.error ?? "Couldn’t load your videos.");
        setVideos((d.videos ?? []).filter((v) => !kinds || kinds.includes(v.kind)));
      })
      .catch((e: Error) => {
        setVideos([]);
        setMsg(e.message);
      });
  }, [open, kinds]);

  if (!state || !state.platforms.some((p) => p.can.list)) return null;
  const listable = state.platforms.filter((p) => p.can.list);
  const def = listable.find((p) => p.id === open);

  async function importPicked() {
    if (!open || !picked.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/social/${open}/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: picked }) });
      const d = (await r.json().catch(() => ({}))) as { keys?: string[]; error?: string };
      if (!r.ok || !d.keys) throw new Error(d.error ?? "Couldn’t import those videos.");
      onKeys?.(d.keys);
      setOpen(null);
    } catch (e) {
      setMsg(humanError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>{label}:</span>
        {listable.map((p) => {
          const connected = state.accounts.some((a) => a.platform === p.id);
          return connected ? (
            <button key={p.id} type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className={`inline-flex h-8 items-center rounded-full border px-3 text-xs ${open === p.id ? "border-ink text-ink" : "border-line text-ink-2"}`}>
              {p.name}
            </button>
          ) : (
            <a key={p.id} href={connectHref(p.id, returnTo)} className="inline-flex h-8 items-center rounded-full border border-dashed border-line px-3 text-xs text-ink-2">
              Connect {p.name}
            </a>
          );
        })}
      </div>
      {open && def && (
        <div className="mt-3 rounded-[var(--radius-md)] border border-line p-3">
          {!def.can.import && (
            <p className="mb-2 text-xs text-muted">
              {def.name} doesn’t let apps download videos. Open one, download it from {def.name}
              {def.manualDownload ? <> (<a className="underline underline-offset-2" href={def.manualDownload} target="_blank" rel="noreferrer">{def.id === "twitch" ? "Video Producer" : def.id === "youtube" ? "YouTube Studio" : "your account"}</a>)</> : null}, then drop the file above.
            </p>
          )}
          {msg && <p className="mb-2 text-xs text-danger">{msg}</p>}
          {videos === null ? (
            <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading your videos…</p>
          ) : videos.length === 0 ? (
            <p className="text-sm text-muted">No videos found on this account.</p>
          ) : (
            <ul className="grid max-h-72 grid-cols-2 gap-2 overflow-auto sm:grid-cols-3">
              {videos.map((v) => {
                const on = picked.includes(v.id);
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      disabled={!v.importable && !v.link}
                      onClick={() => {
                        if (v.importable) setPicked((p) => (on ? p.filter((x) => x !== v.id) : p.length < max ? [...p, v.id] : p));
                        else if (v.link) window.open(v.link, "_blank", "noopener");
                      }}
                      className={`w-full overflow-hidden rounded-lg border text-left ${on ? "border-accent ring-2 ring-accent/40" : "border-line"}`}
                    >
                      {v.thumbnail ? <img src={v.thumbnail} alt="" className="aspect-video w-full object-cover" /> : <div className="aspect-video w-full bg-surface-2" />}
                      <span className="block truncate px-2 pt-1 text-xs text-ink">{v.title}</span>
                      <span className="flex items-center gap-1 px-2 pb-1 text-[11px] text-muted">
                        {fmt(v.duration)} {!v.importable && <><Download className="size-3" aria-hidden /> download</>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {def.can.import && onKeys && (
            <button type="button" onClick={() => void importPicked()} disabled={busy || !picked.length} className="mt-3 inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-bg disabled:opacity-50">
              {busy ? "Importing…" : `Use ${picked.length || ""} video${picked.length === 1 ? "" : "s"}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
