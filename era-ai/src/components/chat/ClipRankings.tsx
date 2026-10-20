"use client";

import { useState } from "react";
import { type RankedClip } from "@/lib/clip-ranking";

export function ClipRankings({ jobId, onUse }: { jobId: string; onUse: (prompt: string) => void }) {
  const [open, setOpen] = useState(false);
  const [clips, setClips] = useState<RankedClip[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(45);
  async function load(target = seconds) {
    setLoading(true);setError("");
    try {
      const r = await fetch(`/api/claude/clips?jobId=${encodeURIComponent(jobId)}&seconds=${target}`, {cache:"no-store"});
      const d = await r.json() as { clips?: RankedClip[]; error?: string; status?: string };
      if(!r.ok) throw Error(d.error??"Couldn't load clips.");
      setClips(d.clips??[]);
      if(d.status==="no-transcript")setError("This project has no saved transcript. Upload footage to get clip suggestions.");
    }catch(e){setError((e as Error).message);} finally {setLoading(false);}
  }
  return <div className="mt-3 rounded-xl border border-line bg-raised px-3 py-3">
    <button type="button" className="text-sm font-medium text-accent-ink" onClick={() => {setOpen(!open);if(!open)void load();}}>
      {open?"Hide":"Show"} ranked short clips
    </button>
    {open&& <div className="mt-3">
      <label className="text-xs text-muted">Target length{" "}
        <select className="rounded border border-line bg-bg p-1" value={seconds} onChange={e=>{const v=Number(e.target.value);setSeconds(v);void load(v);}}>
          <option value={30}>30 seconds</option><option value={45}>45 seconds</option><option value={60}>60 seconds</option>
        </select>
      </label>
      {loading&&<p className="mt-2 text-xs text-muted">Reviewing transcript…</p>}
      {error&&<p role="status" className="mt-2 text-xs text-muted">{error}</p>}
      <ol className="mt-2 space-y-2">
        {clips.map((clip,i)=><li key={`${clip.start}-${clip.end}`} className="rounded-lg border border-line p-3">
          <div className="flex justify-between gap-2 text-xs"><span className="font-medium">#{i+1} · {clip.start.toFixed(1)}–{clip.end.toFixed(1)}s</span><span>{clip.score}/100 heuristic score</span></div>
          <p className="mt-1 text-sm">{clip.title}</p>
          <p className="mt-1 text-xs text-muted">{clip.reasons.join(" · ")}</p>
          <button type="button" className="mt-2 text-xs text-accent-ink underline" onClick={()=>onUse(`Turn the source footage from ${clip.start.toFixed(2)}s to ${clip.end.toFixed(2)}s into a stand-alone short. Keep the original statements accurate.`)}>Use as next edit</button>
        </li>)}
      </ol>
      <p className="mt-2 text-[11px] text-muted">Ratings are transparent editorial heuristics, not predictions of viral performance. Choosing a clip drafts a new request, it doesn't automatically render.</p>
    </div>}
  </div>;
}
