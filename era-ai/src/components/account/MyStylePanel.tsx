"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Film, Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { uploadFootage } from "@/lib/upload-footage";
import { humanError } from "@/lib/ui/human-error";
import { ChannelVideoPicker } from "@/components/social/ChannelVideoPicker";

type Tweaks = { pace?: number; caption_size?: number; zooms?: number; music_db?: number; sfx?: "learned" | "off" | "cuts" | "pops" | "both" };
type MyStyle = {
  status: "queued" | "measuring" | "ready" | "failed";
  progress: number;
  videos: number;
  measured: number;
  card: string[];
  notes: string[];
  error: string | null;
  tweaks: Tweaks;
  musicDb: number | null;
};

const MAX_VIDEOS = 20;
const MAX_BYTES = 2 * 1024 * 1024 * 1024;
const POLL_MS = 3000;

const SLIDERS: { key: "pace" | "caption_size" | "zooms"; label: string; min: number; max: number; step: number; low: string; high: string }[] = [
  { key: "pace", label: "Pace", min: 0.5, max: 1.6, step: 0.05, low: "Faster", high: "Slower" },
  { key: "caption_size", label: "Caption size", min: 0.7, max: 1.4, step: 0.05, low: "Smaller", high: "Bigger" },
  { key: "zooms", label: "Zooms", min: 0, max: 2, step: 0.1, low: "None", high: "More" },
];

/**
 * "My style": the creator uploads their own finished videos and Era learns how they edit (pacing, captions, zooms,
 * b-roll, sound, music, colour, hook, recurring brand elements). The result reads as a short card, tunes with sliders,
 * and is picked as "My style" in the style menu. `compact` (onboarding): no sliders, no delete.
 */
export function MyStylePanel({ compact = false, onReady, onStarted }: { compact?: boolean; onReady?: () => void; onStarted?: () => void }) {
  const [style, setStyle] = useState<MyStyle | null | undefined>(undefined);
  const [uploads, setUploads] = useState<{ name: string; progress: number; error?: string }[]>([]);
  const [busy, setBusy] = useState<"learn" | "tweak" | "delete" | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [tweaks, setTweaks] = useState<Tweaks>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const tweakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyOnce = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/epoch/my-style", { cache: "no-store" });
    if (!res.ok) throw new Error();
    const d = (await res.json()) as { style: MyStyle | null };
    setStyle(d.style);
    if (d.style) setTweaks(d.style.tweaks);
    return d.style;
  }, []);

  useEffect(() => {
    load()
      .then((s) => s && s.status !== "failed" && onStarted?.())
      .catch(() => setStyle(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [load]);

  // Follow a style being learned until it's ready (or failed).
  const learning = style?.status === "queued" || style?.status === "measuring";
  useEffect(() => {
    if (!learning) return;
    const t = setInterval(() => void load().catch(() => undefined), POLL_MS);
    return () => clearInterval(t);
  }, [learning, load]);
  useEffect(() => {
    if (style?.status === "ready" && !readyOnce.current) {
      readyOnce.current = true;
      onReady?.();
    }
  }, [style?.status, onReady]);

  async function learn(files: File[]) {
    const vids = files.filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)).slice(0, MAX_VIDEOS);
    if (!vids.length) return setMessage({ text: "Pick videos (MP4, MOV or WebM).", error: true });
    if (vids.some((f) => f.size > MAX_BYTES)) return setMessage({ text: "Each video can be up to 2 GB.", error: true });
    setBusy("learn");
    setMessage(null);
    setUploads(vids.map((f) => ({ name: f.name, progress: 0 })));
    try {
      const keys: string[] = [];
      for (let i = 0; i < vids.length; i++) {
        try {
          keys.push(await uploadFootage(vids[i], (p) => setUploads((u) => u.map((x, j) => (j === i ? { ...x, progress: p } : x)))));
        } catch (e) {
          setUploads((u) => u.map((x, j) => (j === i ? { ...x, error: humanError(e) } : x)));
        }
      }
      if (!keys.length) throw new Error("None of the videos uploaded. Check your connection and try again.");
      const res = await fetch("/api/epoch/my-style", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys }) });
      const d = (await res.json().catch(() => ({}))) as { style?: MyStyle; error?: string };
      if (!res.ok || !d.style) throw new Error(d.error ?? "Era couldn’t start learning your style.");
      readyOnce.current = false;
      setStyle(d.style);
      onStarted?.();
      setUploads([]);
    } catch (e) {
      setMessage({ text: humanError(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  /** Learning from videos already in Era's storage (imported from a connected account). */
  async function learnKeys(keys: string[]) {
    if (!keys.length) return;
    setBusy("learn");
    setMessage(null);
    try {
      const res = await fetch("/api/epoch/my-style", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys }) });
      const d = (await res.json().catch(() => ({}))) as { style?: MyStyle; error?: string };
      if (!res.ok || !d.style) throw new Error(d.error ?? "Era couldn’t start learning your style.");
      readyOnce.current = false;
      setStyle(d.style);
      onStarted?.();
    } catch (e) {
      setMessage({ text: humanError(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  function tweak(next: Tweaks) {
    setTweaks(next);
    if (tweakTimer.current) clearTimeout(tweakTimer.current);
    tweakTimer.current = setTimeout(async () => {
      setBusy("tweak");
      try {
        const res = await fetch("/api/epoch/my-style", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
        const d = (await res.json().catch(() => ({}))) as { style?: MyStyle; error?: string };
        if (!res.ok || !d.style) throw new Error(d.error ?? "That change couldn’t be saved.");
        setStyle(d.style);
      } catch (e) {
        setMessage({ text: humanError(e), error: true });
      } finally {
        setBusy(null);
      }
    }, 450);
  }

  async function forget() {
    setBusy("delete");
    try {
      await fetch("/api/epoch/my-style", { method: "DELETE" });
      setStyle(null);
      setTweaks({});
      setMessage({ text: "Your style is forgotten." });
    } finally {
      setBusy(null);
    }
  }

  if (style === undefined) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );
  }

  const picker = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm,.mkv"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void learn(files);
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void learn(Array.from(e.dataTransfer.files));
        }}
        disabled={busy !== null || learning}
        className="frame flex w-full flex-col items-center gap-2 border-dashed bg-surface px-6 py-8 text-center transition-colors hover:border-line-strong disabled:opacity-60"
      >
        <UploadCloud className="size-6 text-muted" aria-hidden />
        <span className="text-sm font-medium text-ink">{style ? "Teach it again with other videos" : "Drop 3–20 of your finished videos"}</span>
        <span className="text-xs text-muted">Edits you’re proud of. Era reads how they’re cut, never their content, and deletes the files after.</span>
      </button>
      <ChannelVideoPicker onKeys={(keys) => void learnKeys(keys)} max={MAX_VIDEOS} returnTo="/settings?tab=style" label="Or pick from your channel" />
    </>
  );

  return (
    <div className="grid gap-6">
      {uploads.length > 0 && (
        <ul className="grid gap-1.5" aria-label="Uploading">
          {uploads.map((u) => (
            <li key={u.name} className="flex items-center gap-2 text-xs">
              <Film className="size-3.5 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-ink-2">{u.name}</span>
              {u.error ? <span className="text-danger">{u.error}</span> : <span className="font-mono text-muted">{Math.round(u.progress * 100)}%</span>}
            </li>
          ))}
        </ul>
      )}

      {!style && !uploads.length && picker}

      {style && learning && (
        <div className="frame grid gap-3 bg-raised p-5" role="status" aria-live="polite">
          <p className="flex items-center gap-2 text-sm text-ink">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Learning your style from {style.videos} video{style.videos === 1 ? "" : "s"}…
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(4, Math.round(style.progress * 100))}%` }} />
          </div>
          <p className="text-xs text-muted">Usually a minute or two. You can leave this page.</p>
        </div>
      )}

      {style?.status === "failed" && (
        <div className="grid gap-3">
          <p role="alert" className="text-sm text-danger">{style.error ?? "Your videos couldn’t be read."}</p>
          {picker}
        </div>
      )}

      {style?.status === "ready" && (
        <div className="frame grid gap-4 bg-raised p-5" aria-label="Your style">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <CheckCircle2 className="size-4 text-accent" aria-hidden /> Learned from {style.measured} of your videos
          </p>
          <ul className="grid gap-1.5">
            {style.card.map((line) => (
              <li key={line} className="flex gap-2 text-sm text-ink-2">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          {style.notes.length > 0 && <p className="text-xs text-muted">{style.notes.join(" · ")}</p>}
          <p className="text-xs text-muted">Pick “My style” in the style menu of any new edit.</p>
        </div>
      )}

      {style?.status === "ready" && !compact && (
        <fieldset className="grid gap-5" aria-busy={busy === "tweak"}>
          <legend className="t-label mb-1 text-muted">Fine-tune</legend>
          {SLIDERS.map((s) => (
            <label key={s.key} className="grid gap-1.5">
              <span className="flex justify-between text-sm text-ink">
                {s.label}
                <span className="font-mono text-xs text-muted">{(tweaks[s.key] ?? 1).toFixed(2)}×</span>
              </span>
              <input type="range" min={s.min} max={s.max} step={s.step} value={tweaks[s.key] ?? 1} onChange={(e) => tweak({ ...tweaks, [s.key]: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
              <span className="flex justify-between text-[11px] text-muted"><span>{s.low}</span><span>{s.high}</span></span>
            </label>
          ))}
          <label className="grid gap-1.5">
            <span className="flex justify-between text-sm text-ink">
              Music level
              <span className="font-mono text-xs text-muted">{(tweaks.music_db ?? style.musicDb ?? -20).toFixed(0)} dB</span>
            </span>
            <input type="range" min={-32} max={-12} step={1} value={tweaks.music_db ?? style.musicDb ?? -20} onChange={(e) => tweak({ ...tweaks, music_db: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="grid max-w-xs gap-1.5">
            <span className="text-sm text-ink">Sound effects</span>
            <select value={tweaks.sfx ?? "learned"} onChange={(e) => tweak({ ...tweaks, sfx: e.target.value as Tweaks["sfx"] })} className="h-10 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-sm text-ink">
              <option value="learned">As in my videos</option>
              <option value="off">None</option>
              <option value="cuts">Whoosh on cuts</option>
              <option value="pops">Pops on graphics</option>
              <option value="both">Both</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
              Teach it again
            </Button>
            <Button type="button" variant="ghost" onClick={() => void forget()} disabled={busy !== null}>
              <Trash2 className="size-4" aria-hidden /> Forget my style
            </Button>
          </div>
          <div hidden>{picker}</div>
        </fieldset>
      )}

      {message && (
        <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-danger" : "text-sm text-muted"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
