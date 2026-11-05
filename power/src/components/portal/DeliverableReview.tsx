"use client";
import { useRef, useState } from "react";
import { Check, Clock, Download, Loader2, MessageSquarePlus } from "lucide-react";
import { formatTimecode, isVideoName } from "@/lib/uploads";
import { useApi } from "./useApi";

export interface RevisionRow {
  id: string;
  body: string;
  timecode_seconds: number | null;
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

/** Released delivery: preview player, timecoded change requests, approval and download. */
export function DeliverableReview({ d, canApprove = true }: { d: ReviewDeliverable; canApprove?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [tc, setTc] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [open, setOpen] = useState(false);
  const { call, busy, error } = useApi();
  const playable = d.asset && d.asset.status === "ready" && isVideoName(d.asset.filename);

  const grabTime = () => {
    const t = video.current?.currentTime ?? 0;
    video.current?.pause();
    setTc(Math.round(t * 10) / 10);
    setOpen(true);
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
            <button type="button" onClick={playable ? grabTime : () => (setTc(null), setOpen(true))} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3.5 text-[12px] font-medium hover:bg-mist">
              <MessageSquarePlus className="h-3.5 w-3.5" /> {playable ? "Comment at current time" : "Request changes"}
            </button>
            {canApprove && !d.client_approved_at && d.stage === "delivered" && (
              <button type="button" disabled={busy} onClick={() => call(`/api/deliverables/${d.id}/approve`, "POST")} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-medium text-white disabled:opacity-50">
                <Check className="h-3.5 w-3.5" /> Approve
              </button>
            )}
          </div>
        </div>

        {open && (
          <form
            className="mt-4 rounded-2xl bg-paper p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call(`/api/deliverables/${d.id}/revisions`, "POST", { body, timecodeSeconds: tc })) {
                setBody("");
                setOpen(false);
              }
            }}
          >
            <div className="mb-2 flex items-center gap-2 text-[12px]">
              {tc !== null ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-crimson px-2.5 py-1 font-mono text-white">
                  <Clock className="h-3 w-3" /> {formatTimecode(tc)}
                </span>
              ) : (
                <span className="text-stone">General note (no timecode)</span>
              )}
              {tc !== null && (
                <button type="button" className="text-stone underline underline-offset-2" onClick={() => setTc(null)}>
                  remove timecode
                </button>
              )}
            </div>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={3} maxLength={4000} rows={3} autoFocus placeholder="Describe what should change…" aria-label="Revision request" className="w-full rounded-xl border border-line bg-white p-3 text-[13px] outline-none focus:border-ink" />
            {error && <p className="mt-1 text-[12px] text-crimson" role="alert">{error}</p>}
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-full px-3 text-[12px] hover:bg-mist">Cancel</button>
              <button disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-medium text-white disabled:opacity-50">
                {busy && <Loader2 className="h-3 w-3 animate-spin" />} Send request
              </button>
            </div>
          </form>
        )}

        {d.revisions.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-line/70 pt-4">
            {d.revisions.map((r) => (
              <li key={r.id} className="flex gap-3 text-[13px]">
                {r.timecode_seconds !== null ? (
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
                  <span className="h-6 shrink-0 rounded-full bg-mist px-2 font-mono text-[11px] leading-6">note</span>
                )}
                <div className="min-w-0">
                  <p className="leading-snug">{r.body}</p>
                  <p className="mt-0.5 text-[11px] text-stone">
                    {r.author_name} · {new Date(r.created_at).toLocaleDateString()} · {r.status === "resolved" ? "Resolved" : "Open"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
