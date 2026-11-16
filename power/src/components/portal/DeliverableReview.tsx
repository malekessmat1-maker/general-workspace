"use client";
import { useRef, useState } from "react";
import { Check, Clock, Download, Loader2, MessageSquarePlus } from "lucide-react";
import { formatTimecode, isVideoName, revisionWhen } from "@/lib/uploads";
import { useApi } from "./useApi";

export interface RevisionRow {
  id: string;
  body: string;
  timecode_seconds: number | null;
  timeframe?: string | null;
  response?: string | null;
  responded_at?: string | null;
  status: string;
  author_name: string;
  created_at: string;
}

export interface ReviewDeliverable {
  id: string;
  title: string;
  stage: string;
  client_approved_at: string | null;
  asset: { id: string; filename: string; status: string } | null;
  revisions: RevisionRow[];
}

/** Released delivery: preview player, the Revisions box (timeframe + what to change), approval and download. */
export function DeliverableReview({ d, canApprove = true, staff = false }: { d: ReviewDeliverable; canApprove?: boolean; staff?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [timeframe, setTimeframe] = useState("");
  const [body, setBody] = useState("");
  const [askedNoTime, setAskedNoTime] = useState(false);
  const [sent, setSent] = useState(false);
  const { call, busy, error } = useApi();
  const playable = d.asset && d.asset.status === "ready" && isVideoName(d.asset.filename);

  /** Puts the player's current time into the timeframe box (start, or start – end if a start is already there). */
  const grabTime = () => {
    const t = formatTimecode(Math.round(video.current?.currentTime ?? 0));
    video.current?.pause();
    setTimeframe((cur) => (cur && !cur.includes("–") && cur !== t ? `${cur} – ${t}` : t));
    setAskedNoTime(false);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeframe.trim() && !askedNoTime) {
      setAskedNoTime(true);
      return;
    }
    if (await call(`/api/deliverables/${d.id}/revisions`, "POST", { body, timeframe: timeframe.trim() || null })) {
      setBody("");
      setTimeframe("");
      setAskedNoTime(false);
      setSent(true);
      setTimeout(() => setSent(false), 4000);
    }
  };

  return (
    <article className="overflow-hidden rounded-[22px] bg-white hairline">
      <div className="relative aspect-video bg-ink">
        {playable ? (
          <video ref={video} src={`/api/assets/${d.asset!.id}/download?inline=1`} controls playsInline preload="metadata" className="h-full w-full" />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-[13px] text-white/60">
            {d.asset ? "Preview isn't available for this format — download to view." : "Sample deliverable — no file attached (demo data)."}
          </div>
        )}
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold tracking-[-0.02em]">{d.title}</h3>
            <p className="mt-0.5 text-[12px] text-stone">
              {d.stage === "revision_requested" ? "Changes requested — the team is on it" : d.client_approved_at ? "Approved by you" : "Awaiting your feedback"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {d.asset?.status === "ready" && (
              <a href={`/api/assets/${d.asset.id}/download`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3.5 text-[12px] font-medium hover:bg-mist">
                <Download className="h-3.5 w-3.5" /> Download
              </a>
            )}
            {canApprove && !d.client_approved_at && d.stage === "delivered" && (
              <button type="button" disabled={busy} onClick={() => call(`/api/deliverables/${d.id}/approve`, "POST")} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-medium text-white disabled:opacity-50">
                <Check className="h-3.5 w-3.5" /> Approve
              </button>
            )}
          </div>
        </div>

        {!staff && <form onSubmit={send} className="mt-4 rounded-2xl bg-paper p-3.5 sm:p-4" aria-labelledby={`rev-${d.id}`}>
          <p id={`rev-${d.id}`} className="flex items-center gap-2 text-[14px] font-semibold">
            <MessageSquarePlus className="h-4 w-4 text-crimson" /> Revisions
          </p>
          <p className="mt-1 text-[12.5px] text-stone">Tell us what to change. Add the timeframe so we know exactly where — it&apos;s optional, but it makes your revision faster.</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-[12px] font-medium">
              Timeframe <span className="font-normal text-stone">(optional)</span>
              <input
                value={timeframe}
                onChange={(e) => {
                  setTimeframe(e.target.value);
                  setAskedNoTime(false);
                }}
                maxLength={60}
                placeholder="e.g. 0:45 – 1:10"
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 font-mono text-[13px] outline-none focus:border-ink"
              />
            </label>
            {playable && (
              <button type="button" onClick={grabTime} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-medium hairline hover:bg-mist">
                <Clock className="h-3.5 w-3.5" /> Use video time
              </button>
            )}
          </div>
          <label className="mt-3 block text-[12px] font-medium">
            What do you want changed?
            <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={3} maxLength={4000} rows={3} placeholder="e.g. Make the captions bigger here and swap the music for something calmer." className="mt-1 w-full rounded-xl border border-line bg-white p-3 text-[13px] font-normal outline-none focus:border-ink" />
          </label>
          {askedNoTime && (
            <p role="alert" className="mt-2 rounded-xl bg-[#fbf1dc] px-3 py-2 text-[12.5px] text-[#8a5a00]">
              You didn&apos;t add a timeframe. Add one above so we know where in the video — or press Send again to send without it.
            </p>
          )}
          {error && <p className="mt-1 text-[12px] text-crimson" role="alert">{error}</p>}
          {sent && (
            <p role="status" className="mt-2 text-[12.5px] text-[#14532d]">
              Sent — the team is on it.
            </p>
          )}
          <div className="mt-3 flex justify-end">
            <button disabled={busy || body.trim().length < 3} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[12.5px] font-medium text-white disabled:opacity-40">
              {busy && <Loader2 className="h-3 w-3 animate-spin" />} {askedNoTime ? "Send without timeframe" : "Send revision"}
            </button>
          </div>
        </form>}

        {d.revisions.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-line/70 pt-4">
            {d.revisions.map((r) => (
              <li key={r.id} className="flex gap-3 text-[13px]">
                {r.timecode_seconds !== null && !r.timeframe ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (video.current) {
                        video.current.currentTime = r.timecode_seconds!;
                        video.current.play().catch(() => null);
                      }
                    }}
                    className="h-6 shrink-0 rounded-full bg-mist px-2 font-mono text-[11px] hover:bg-crimson hover:text-white"
                    aria-label={`Jump to ${formatTimecode(r.timecode_seconds)}`}
                  >
                    {formatTimecode(r.timecode_seconds)}
                  </button>
                ) : (
                  <span className="h-6 shrink-0 rounded-full bg-mist px-2 font-mono text-[11px] leading-6">{revisionWhen(r)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">{r.body}</p>
                  <p className="mt-0.5 text-[11px] text-stone">
                    {r.author_name} · {new Date(r.created_at).toLocaleDateString()} · {r.status === "resolved" ? "Done" : "Open"}
                  </p>
                  {r.response && (
                    <div className="mt-2 rounded-xl bg-ink px-3 py-2 text-[12.5px] text-white">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-crimson">POWER replied</span>
                      <p className="mt-0.5 leading-snug whitespace-pre-wrap">{r.response}</p>
                    </div>
                  )}
                  {staff && <RevisionReply id={r.id} status={r.status} hasReply={!!r.response} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

/** Admin: answer a revision request (the client sees it under their request) and mark it done or reopen it. */
function RevisionReply({ id, status, hasReply }: { id: string; status: string; hasReply: boolean }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(!hasReply && status !== "resolved");
  const { call, busy, error } = useApi();
  return (
    <div className="mt-2">
      {open ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call(`/api/admin/revisions/${id}`, "PATCH", { response: text })) {
              setText("");
              setOpen(false);
            }
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input value={text} onChange={(e) => setText(e.target.value)} required maxLength={4000} placeholder="Reply to the client…" aria-label="Reply to this revision" className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[12.5px] outline-none focus:border-ink" />
          <button disabled={busy || !text.trim()} className="h-9 rounded-full bg-ink px-3.5 text-[12px] font-medium text-white disabled:opacity-40">
            Send reply
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="text-[11.5px] font-medium text-stone underline underline-offset-2 hover:text-ink">
          {hasReply ? "Reply again" : "Reply"}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => call(`/api/admin/revisions/${id}`, "PATCH", { status: status === "resolved" ? "open" : "resolved" })}
        className="mt-1.5 inline-flex h-7 items-center rounded-full bg-paper px-3 text-[11.5px] font-medium hover:bg-mist disabled:opacity-40"
      >
        {status === "resolved" ? "Reopen" : "Mark as done"}
      </button>
      {error && <p className="mt-1 text-[11.5px] text-crimson" role="alert">{error}</p>}
    </div>
  );
}
