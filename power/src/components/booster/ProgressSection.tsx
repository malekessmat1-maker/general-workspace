"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Link2, Radio, Send } from "lucide-react";
import { ProgressGraph, type GraphNode } from "./ProgressGraph";

export interface Snapshot {
  version: number;
  nodes: GraphNode[];
  updates: { id: string; message: string; link?: string | null; author: string | null; created_at: string }[];
}

/** Subscribes to live progress (SSE). Falls back to polling if the stream keeps failing. */
function useLiveProgress(projectId: string, initial: Snapshot) {
  const [snap, setSnap] = useState(initial);
  const [live, setLive] = useState(false);
  const failures = useRef(0);

  useEffect(() => {
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let stopped = false;
    const apply = (s: Snapshot) => setSnap((cur) => (s.version >= cur.version ? s : cur));
    const startPolling = () => {
      if (poll) return;
      poll = setInterval(async () => {
        const r = await fetch(`/api/booster/${projectId}/progress`, { cache: "no-store" }).catch(() => null);
        if (r?.ok) apply(await r.json());
      }, 2500);
    };
    const open = () => {
      if (stopped) return;
      es = new EventSource(`/api/booster/${projectId}/stream`);
      es.onopen = () => setLive(true);
      es.onmessage = (e) => {
        failures.current = 0;
        try {
          apply(JSON.parse(e.data));
        } catch {}
      };
      es.onerror = () => {
        setLive(false);
        failures.current++;
        if (failures.current > 4) {
          es?.close();
          startPolling();
        }
      };
    };
    open();
    return () => {
      stopped = true;
      es?.close();
      if (poll) clearInterval(poll);
    };
  }, [projectId]);

  return { snap, setSnap, live };
}

export function ProgressSection({ projectId, initial, staff }: { projectId: string; initial: Snapshot; staff: boolean }) {
  const { snap, setSnap, live } = useLiveProgress(projectId, initial);
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const toggle = async (key: string, connected: boolean) => {
    setError(null);
    const prev = snap;
    // Optimistic: the cable lights up immediately.
    setSnap({ ...snap, nodes: snap.nodes.map((n) => (n.key === key ? { ...n, connected, connectedAt: connected ? new Date().toISOString() : null } : n)) });
    const r = await fetch(`/api/booster/${projectId}/progress`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ node: key, connected }) }).catch(() => null);
    if (!r?.ok) {
      setSnap(prev);
      setError((await r?.json().catch(() => null))?.error ?? "Couldn't save — check your connection and try again.");
      return;
    }
    setSnap(await r.json());
  };

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;
    setSending(true);
    setError(null);
    const r = await fetch(`/api/booster/${projectId}/updates`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: msg, link: link.trim() }) }).catch(() => null);
    setSending(false);
    if (!r?.ok) return setError((await r?.json().catch(() => null))?.error ?? "Couldn't post the update.");
    setSnap(await r.json());
    setMsg("");
    setLink("");
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="rounded-[28px] bg-white p-4 hairline sm:p-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <p className="eyebrow">Live progress</p>
            <h3 className="mt-1 text-[18px] font-semibold tracking-[-0.03em]">{staff ? "Drag each finished part into DONE" : "Watch your edit come together"}</h3>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${live ? "bg-[#e7f4ec] text-[#17663a]" : "bg-mist text-stone"}`}>
            <Radio className="h-3 w-3" /> {live ? "Live" : "Connecting"}
          </span>
        </div>
        <ProgressGraph nodes={snap.nodes} editable={staff} onToggle={toggle} />
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-crimson/8 px-4 py-2.5 text-[13px] text-crimson">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-[28px] bg-white p-5 hairline">
        <p className="eyebrow">Messages from POWER</p>
        {staff && (
          <form onSubmit={post} className="mt-3 space-y-2 rounded-2xl bg-paper p-3">
            <textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Message the client — e.g. Here's the first cut, tell us what you think"
              aria-label="Message to the client"
              className="w-full rounded-xl border border-line bg-white p-3 text-[13px] outline-none focus:border-ink/30"
            />
            <div className="flex gap-2">
              <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3">
                <Link2 className="h-4 w-4 shrink-0 text-stone" />
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Video or file link (optional)" aria-label="Link for the client" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
              </label>
              <button type="submit" disabled={sending || !msg.trim()} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 text-[13px] font-medium text-white disabled:opacity-40" aria-label="Send message">
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
          </form>
        )}
        <ol className="mt-4 space-y-3" aria-live="polite">
          {snap.updates.length ? (
            snap.updates.map((u) => (
              <li key={u.id} className="rounded-2xl bg-paper p-3">
                <p className="whitespace-pre-wrap text-[13px] leading-snug text-ink">{u.message}</p>
                {u.link && (
                  <a href={u.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[12px] font-medium text-white hover:bg-char">
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Open link</span>
                  </a>
                )}
                <p className="mt-1 font-mono text-[10px] text-stone">
                  {u.author ?? "POWER"} · {new Date(u.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </p>
              </li>
            ))
          ) : (
            <li className="rounded-2xl border border-dashed border-line p-4 text-center text-[12.5px] text-stone">No messages yet. They appear here the moment the team sends one.</li>
          )}
        </ol>
      </div>
    </div>
  );
}
