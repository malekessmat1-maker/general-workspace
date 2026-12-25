"use client";

import { useEffect, useRef, useState } from "react";

type Beat = { index: number; start: number; end: number; text: string; treatment: string };
type Status = {
  id?: string;
  state?: string;
  progress?: number;
  error?: string | null;
  preview_url?: string;
  download_url?: string;
  made?: { duration_seconds?: number; beats?: Beat[] };
};

export function EpochStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [style, setStyle] = useState("editorial_minimal");
  const [aspect, setAspect] = useState("16:9");
  const [brief, setBrief] = useState("auto");
  const [phase, setPhase] = useState<"idle" | "uploading" | "working" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [started, setStarted] = useState<number>(0);
  const [now, setNow] = useState<number>(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  useEffect(() => {
    if (phase !== "uploading" && phase !== "working") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  async function go() {
    if (!file) return;
    setPhase("uploading"); setMsg("Sending the file to Epoch and reading it…"); setStatus(null);
    setStarted(Date.now()); setNow(Date.now());
    const fd = new FormData();
    fd.set("file", file); fd.set("style", style); fd.set("aspect", aspect); fd.set("brief", brief);
    const r = await fetch("/api/epoch-studio/start", { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) { setPhase("error"); setMsg(j.error ?? "Could not start."); return; }
    setPhase("working"); setMsg("Epoch is making the video…");
    timer.current = setInterval(async () => {
      const s = await fetch(`/api/epoch-studio/status?id=${encodeURIComponent(j.id)}`).then((x) => x.json()).catch(() => null);
      if (!s) return;
      setStatus(s);
      if (s.state === "succeeded") { setPhase("done"); setMsg("Done."); if (timer.current) clearInterval(timer.current); }
      if (s.state === "failed" || s.state === "cancelled") {
        setPhase("error"); setMsg(`Epoch stopped: ${s.error ?? s.state}`); if (timer.current) clearInterval(timer.current);
      }
    }, 5000);
  }

  const secs = started ? Math.round((now - started) / 1000) : 0;
  const busy = phase === "uploading" || phase === "working";
  const sel = "rounded-lg border border-white/15 bg-transparent px-3 py-2";

  return (
    <div className="grid gap-8">
      <div className="grid gap-4 rounded-2xl border border-white/10 p-6">
        <input type="file" accept="video/*,audio/*" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <div className="flex flex-wrap gap-3">
          <select className={sel} value={style} disabled={busy} onChange={(e) => setStyle(e.target.value)}>
            <option value="editorial_minimal">Editorial minimal</option>
            <option value="bold_creator">Bold creator</option>
            <option value="cinematic_doc">Cinematic documentary</option>
          </select>
          <select className={sel} value={aspect} disabled={busy} onChange={(e) => setAspect(e.target.value)}>
            <option value="16:9">16:9 landscape</option>
            <option value="9:16">9:16 vertical</option>
            <option value="1:1">1:1 square</option>
          </select>
          <select className={sel} value={brief} disabled={busy} onChange={(e) => setBrief(e.target.value)}>
            <option value="auto">Purpose: automatic</option>
            <option value="explainer">Explainer</option>
            <option value="story">Story</option>
            <option value="ad">Ad</option>
            <option value="footage">My footage</option>
          </select>
          <button className="btn-era rounded-lg bg-white px-5 py-2 font-medium text-black disabled:opacity-40" disabled={!file || busy} onClick={go}>
            Make the video
          </button>
        </div>
        {phase !== "idle" && (
          <p data-testid="studio-status">
            {msg} {busy && `(${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`}
            {busy && status?.progress != null && ` · ${Math.round(status.progress * 100)}%`}
            {busy && ")"}
          </p>
        )}
      </div>
      {phase === "done" && status?.preview_url && (
        <div className="grid gap-4">
          <video data-testid="studio-video" src={status.preview_url} controls className="w-full max-w-3xl rounded-xl" />
          <p>
            Finished in {Math.floor(secs / 60)} min {secs % 60} s.{" "}
            {status.download_url && <a className="underline" href={status.download_url}>Download the full-quality video</a>}
            {" "}(links work for one hour)
          </p>
          {status.made?.beats && (
            <ol className="grid gap-1 text-sm opacity-80">
              {status.made.beats.map((b) => (
                <li key={b.index}>{b.start.toFixed(1)}s · {b.treatment} · “{b.text}”</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
