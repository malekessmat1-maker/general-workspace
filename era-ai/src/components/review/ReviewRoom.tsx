"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Columns2, Download, Loader2, Lock, MapPin, MessageSquare, Pause, PenLine, Play, RotateCcw, Trash2, X,
} from "lucide-react";
import { frameAt, timeOfFrame, timecode } from "./timecode";

type Version = { index: number; label: string; duration: number | null; aspect: string | null; fps: number; added_at: string };
type Link = {
  title: string; decision: "open" | "approved" | "changes"; decision_by: string | null; decision_note: string | null; decided_at: string | null;
  versions: Version[]; allow_download: boolean; expires_at: string | null; viewer: string | null; can_manage: boolean; videoBase: string;
};
type Stroke = { color: string; points: [number, number][] };
type Comment = {
  id: string; version: number; frame: number; fps: number; x: number | null; y: number | null; drawing: Stroke[] | null; body: string; author_name: string;
  by_team: boolean; mentions: string[]; parent_id: string | null; resolved: boolean; resolved_by: string | null; created_at: string;
};

const PEN = "#FF4D2E";

function browserKey(): string {
  try {
    let k = localStorage.getItem("era-review-key");
    if (!k || !/^[A-Za-z0-9_-]{20,64}$/.test(k)) {
      const b = crypto.getRandomValues(new Uint8Array(24));
      k = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      localStorage.setItem("era-review-key", k);
    }
    return k;
  } catch {
    return "";
  }
}

const myComments = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem("era-review-mine") ?? "[]") as string[]);
  } catch {
    return new Set();
  }
};
const rememberMine = (id: string) => {
  try {
    const s = myComments();
    s.add(id);
    localStorage.setItem("era-review-mine", JSON.stringify([...s].slice(-500)));
  } catch {}
};

/**
 * A review link, for anyone who has it: the video with frame-accurate controls, comments pinned to frames (with a pin
 * and a drawing), replies, @mentions, resolve, version compare, and approve / request changes. No login needed.
 */
export function ReviewRoom({ token }: { token: string }) {
  const [state, setState] = useState<"loading" | "locked" | "gone" | "ready">("loading");
  const [link, setLink] = useState<Link | null>(null);
  const [title, setTitle] = useState("");
  const [comments, setComments] = useState<Comment[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  const [compare, setCompare] = useState<number | null>(null);
  const [name, setName] = useState("");

  const api = `/api/review/link/${token}`;

  const load = useCallback(async () => {
    const res = await fetch(api, { cache: "no-store" }).catch(() => null);
    if (!res || res.status === 404) return setState("gone");
    const d = (await res.json()) as { locked: boolean; title?: string; link?: Link };
    if (d.locked) {
      setTitle(d.title ?? "");
      return setState("locked");
    }
    setLink(d.link!);
    setVersion((v) => (v === 0 ? d.link!.versions.length - 1 : Math.min(v, d.link!.versions.length - 1)));
    setState("ready");
  }, [api]);

  const loadComments = useCallback(async () => {
    const res = await fetch(`${api}/comments`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const d = (await res.json()) as { comments: Comment[]; people: string[] };
    setComments(d.comments);
    setPeople(d.people);
  }, [api]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the link once, from the server
    void load();
    try {
      setName(localStorage.getItem("era-review-name") ?? "");
    } catch {}
  }, [load]);
  useEffect(() => {
    if (state !== "ready") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- comments come from the server, refreshed every 15 s
    void loadComments();
    const t = setInterval(() => void loadComments(), 15_000);
    return () => clearInterval(t);
  }, [state, loadComments]);

  if (state === "loading") return <Centered><Loader2 className="size-5 animate-spin text-muted" aria-label="Loading" /></Centered>;
  if (state === "gone")
    return (
      <Centered>
        <p className="font-display text-xl font-semibold">This review link isn’t available</p>
        <p className="mt-2 max-w-sm text-center text-sm text-muted">It may have expired or been turned off. Ask the person who shared it for a new link.</p>
      </Centered>
    );
  if (state === "locked") return <Unlock api={api} title={title} onUnlocked={load} />;
  if (!link) return null;

  const viewerName = link.viewer ?? name;
  return (
    <div className="container-era pb-16 pt-6 md:pt-10">
      <Header link={link} api={api} name={viewerName} setName={setName} onChanged={load} />
      <div className={`mt-6 grid gap-6 ${compare === null ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
        <Player
          key={`${version}-${compare}`}
          link={link} version={version} setVersion={setVersion} compare={compare} setCompare={setCompare}
          comments={comments} people={people} api={api} name={viewerName} setName={setName} isTeam={Boolean(link.viewer)} onPosted={loadComments}
        />
        {compare === null && <Thread comments={comments} version={version} api={api} name={viewerName} canManage={link.can_manage} onChange={loadComments} />}
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="container-era flex min-h-[60vh] flex-col items-center justify-center py-16">{children}</div>;
}

function Unlock({ api, title, onUnlocked }: { api: string; title: string; onUnlocked: () => void }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return onUnlocked();
    const d = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
    setError(d?.error ?? "That didn’t work. Try again.");
  }
  return (
    <Centered>
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <Lock className="size-5 text-accent-ink" aria-hidden />
        <h1 className="mt-3 font-display text-xl font-semibold">{title || "Review"}</h1>
        <p className="mt-1 text-sm text-muted">This video is protected. Enter the password you were given.</p>
        <label className="mt-5 block text-sm font-medium" htmlFor="rv-pw">Password</label>
        <input id="rv-pw" type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} required
          className="mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-bg px-3 text-[0.9375rem]" />
        {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !pw} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-accent font-medium text-on-accent disabled:opacity-50">
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Open video
        </button>
      </form>
    </Centered>
  );
}

const DECISION: Record<Link["decision"], { label: string; cls: string }> = {
  open: { label: "In review", cls: "bg-raised text-ink-2" },
  approved: { label: "Approved", cls: "bg-[color-mix(in_oklab,var(--success,#16a34a)_18%,transparent)] text-ink" },
  changes: { label: "Changes requested", cls: "bg-[color-mix(in_oklab,var(--accent)_18%,transparent)] text-ink" },
};

function Header({ link, api, name, setName, onChanged }: { link: Link; api: string; name: string; setName: (s: string) => void; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState<null | "approved" | "changes">(null);
  const [error, setError] = useState<string | null>(null);
  const d = DECISION[link.decision];

  async function decide(decision: "approved" | "changes" | "open") {
    if (!name.trim()) return setError("Add your name first, so the team knows who decided.");
    setBusy(decision);
    setError(null);
    const res = await fetch(`${api}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, name, note: note || null }) }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      return setError(j?.error ?? "That didn’t save. Try again.");
    }
    setAsking(null);
    setNote("");
    onChanged();
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="t-label text-muted">Review</p>
        <h1 className="mt-2 truncate font-display text-2xl font-semibold tracking-tight md:text-3xl">{link.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d.cls}`}>{d.label}</span>
          {link.decision !== "open" && link.decision_by && <span>by {link.decision_by}{link.decision_note ? `: “${link.decision_note}”` : ""}</span>}
          {link.expires_at && <span>· link works until {new Date(link.expires_at).toLocaleDateString([], { dateStyle: "medium" })}</span>}
        </p>
      </div>
      <div className="flex flex-col items-start gap-2 md:items-end">
        {!link.viewer && (
          <input aria-label="Your name" placeholder="Your name" value={name} maxLength={80}
            onChange={(e) => { setName(e.target.value); try { localStorage.setItem("era-review-name", e.target.value); } catch {} }}
            className="h-10 w-56 rounded-full border border-line-strong bg-bg px-4 text-sm" />
        )}
        {asking ? (
          <div className="flex w-full flex-col gap-2 rounded-2xl border border-line bg-surface p-3 md:w-80">
            <p className="text-sm font-medium">{asking === "approved" ? "Approve this version?" : "What needs to change?"}</p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} placeholder="Add a note (optional)"
              className="w-full resize-none rounded-xl border border-line-strong bg-bg p-2 text-sm" />
            <div className="flex gap-2">
              <button type="button" onClick={() => void decide(asking)} disabled={Boolean(busy)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {asking === "approved" ? "Approve" : "Request changes"}
              </button>
              <button type="button" onClick={() => setAsking(null)} className="h-9 rounded-full px-3 text-sm text-muted hover:text-ink">Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {link.decision === "open" ? (
              <>
                <button type="button" onClick={() => setAsking("changes")} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-medium hover:border-ink">
                  <RotateCcw className="size-4" aria-hidden /> Request changes
                </button>
                <button type="button" onClick={() => setAsking("approved")} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-bg">
                  <Check className="size-4" aria-hidden /> Approve
                </button>
              </>
            ) : (
              <button type="button" onClick={() => void decide("open")} disabled={Boolean(busy)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm hover:border-ink">
                Reopen review
              </button>
            )}
          </div>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </div>
  );
}

/** The video (or two side by side), frame controls, markers for comments, and the comment composer with pin and pen. */
function Player(props: {
  link: Link; version: number; setVersion: (n: number) => void; compare: number | null; setCompare: (n: number | null) => void; comments: Comment[];
  people: string[]; api: string; name: string; setName: (s: string) => void; isTeam: boolean; onPosted: () => void;
}) {
  const { link, version, setVersion, compare, setCompare, comments, people, api, name, isTeam, onPosted } = props;
  const ver = link.versions[version];
  const fps = ver?.fps ?? 30;
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(ver?.duration ?? 0);
  const [mode, setMode] = useState<"none" | "pin" | "pen">("none");
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawingNow, setDrawingNow] = useState<Stroke | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Comment | null>(null);
  const ratio = (ver?.aspect ?? "9:16").replace(":", " / ");
  // The frame hugs the video: as wide as the column allows, but never taller than 70% of the screen.
  const [rw, rh] = (ver?.aspect ?? "9:16").split(":").map(Number);
  const stageWidth = `min(100%, calc(${compare !== null ? 60 : 70}vh * ${rw || 9} / ${rh || 16}))`;

  // Follow the playing frame (requestVideoFrameCallback where the browser has it, so the timecode is exact).
  useEffect(() => {
    const v = a.current;
    if (!v) return;
    let stop = false;
    type RVFC = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };
    const rv = v as RVFC;
    const tick = (_: number, meta?: { mediaTime: number }) => {
      if (stop) return;
      setFrame(frameAt(meta?.mediaTime ?? v.currentTime, fps));
      if (rv.requestVideoFrameCallback) rv.requestVideoFrameCallback(tick);
      else requestAnimationFrame(() => tick(0));
    };
    if (rv.requestVideoFrameCallback) rv.requestVideoFrameCallback(tick);
    else requestAnimationFrame(() => tick(0));
    const onTime = () => setFrame(frameAt(v.currentTime, fps));
    v.addEventListener("seeked", onTime);
    return () => {
      stop = true;
      v.removeEventListener("seeked", onTime);
    };
  }, [fps]);

  const seek = useCallback((f: number) => {
    const t = timeOfFrame(Math.max(0, f), fps);
    for (const v of [a.current, b.current]) if (v) v.currentTime = Math.min(t, (v.duration || t) - 0.5 / fps);
    setFrame(Math.max(0, f));
  }, [fps]);

  function togglePlay() {
    const v = a.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      void b.current?.play();
      setPlaying(true);
      setShown(null);
    } else {
      v.pause();
      b.current?.pause();
      setPlaying(false);
      if (b.current) b.current.currentTime = v.currentTime;
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === " " || e.key === "k") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        a.current?.pause();
        b.current?.pause();
        setPlaying(false);
        seek(frame - (e.shiftKey ? fps : 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        a.current?.pause();
        b.current?.pause();
        setPlaying(false);
        seek(frame + (e.shiftKey ? fps : 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Showing a comment: pause on its frame and draw its pin and strokes.
  useEffect(() => {
    function onShow(e: Event) {
      const c = (e as CustomEvent<Comment>).detail;
      if (c.version !== version) setVersion(c.version);
      a.current?.pause();
      b.current?.pause();
      setPlaying(false);
      seek(c.frame);
      setShown(c);
    }
    window.addEventListener("era-review-show", onShow);
    return () => window.removeEventListener("era-review-show", onShow);
  }, [seek, version, setVersion]);

  function point(e: React.PointerEvent): [number, number] {
    const r = stage.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  }
  function down(e: React.PointerEvent) {
    if (mode === "none") return;
    a.current?.pause();
    setPlaying(false);
    setShown(null);
    const [x, y] = point(e);
    if (mode === "pin") return setPin({ x, y });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrawingNow({ color: PEN, points: [[x, y]] });
  }
  function move(e: React.PointerEvent) {
    if (mode !== "pen" || !drawingNow || drawingNow.points.length >= 400) return;
    const p = point(e);
    setDrawingNow({ ...drawingNow, points: [...drawingNow.points, p] });
  }
  function up() {
    if (drawingNow && strokes.length < 20) setStrokes([...strokes, drawingNow]);
    setDrawingNow(null);
  }

  async function post() {
    if (!isTeam && !name.trim()) return setError("Add your name at the top first.");
    if (!body.trim() && !strokes.length) return setError("Write a comment or draw on the frame.");
    setBusy(true);
    setError(null);
    const res = await fetch(`${api}/comments`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, frame, fps, x: pin?.x ?? null, y: pin?.y ?? null, drawing: strokes.length ? strokes : null, body, name, authorKey: browserKey() || null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      return setError(j?.error ?? "That comment didn’t save. Try again.");
    }
    const j = (await res.json()) as { comment: Comment };
    rememberMine(j.comment.id);
    setBody("");
    setPin(null);
    setStrokes([]);
    setMode("none");
    onPosted();
  }

  const markers = useMemo(() => comments.filter((c) => c.version === version && !c.parent_id), [comments, version]);
  const total = Math.max(1, Math.round((duration || ver?.duration || 1) * fps));
  const overlayStrokes = [...(shown?.drawing ?? []), ...strokes, ...(drawingNow ? [drawingNow] : [])];
  const overlayPin = pin ?? (shown && shown.x !== null && shown.y !== null ? { x: shown.x, y: shown.y } : null);
  const src = (i: number) => `${link.videoBase}?v=${i}`;
  const mentionPick = people.filter((p) => p && body.match(/@([\p{L}\p{N}]*)$/u) && p.toLowerCase().startsWith((body.match(/@([\p{L}\p{N}]*)$/u)?.[1] ?? "").toLowerCase())).slice(0, 5);

  return (
    <div className="min-w-0">
      <div className={`grid gap-3 ${compare !== null ? "md:grid-cols-2" : ""}`}>
        {compare !== null && (
          <figure className="min-w-0">
            <video ref={b} src={src(compare)} playsInline muted preload="metadata" className="mx-auto rounded-xl bg-black object-contain" style={{ aspectRatio: ratio, width: stageWidth }} />
            <figcaption className="mt-1.5 text-center text-xs text-muted">{link.versions[compare]?.label}</figcaption>
          </figure>
        )}
        <figure className="min-w-0">
          <div ref={stage} className={`relative mx-auto overflow-hidden rounded-xl bg-black ${mode !== "none" ? "cursor-crosshair touch-none" : ""}`} style={{ aspectRatio: ratio, width: stageWidth }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
            <video ref={a} src={src(version)} playsInline preload="metadata" className="absolute inset-0 size-full object-contain"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} onEnded={() => setPlaying(false)} onClick={() => mode === "none" && togglePlay()} />
            <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden>
              {overlayStrokes.map((s, i) => (
                <polyline key={i} points={s.points.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke={s.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {overlayPin && (
              <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-accent" style={{ left: `${overlayPin.x * 100}%`, top: `${overlayPin.y * 100}%` }}>
                <MapPin className="size-7 drop-shadow" fill="currentColor" stroke="white" aria-hidden />
              </span>
            )}
          </div>
          {compare !== null && <figcaption className="mt-1.5 text-center text-xs text-muted">{ver?.label}</figcaption>}
        </figure>
      </div>

      {/* transport */}
      <div className="mt-3 rounded-2xl border border-line bg-surface p-3">
        <div className="relative h-6">
          <input type="range" min={0} max={total - 1} value={Math.min(frame, total - 1)} aria-label="Position"
            onChange={(e) => { a.current?.pause(); setPlaying(false); setShown(null); seek(Number(e.target.value)); }}
            className="absolute inset-x-0 top-1/2 w-full -translate-y-1/2 accent-[var(--accent)]" />
          {markers.map((c) => (
            <button key={c.id} type="button" title={`${timecode(c.frame, c.fps)} · ${c.author_name}`} aria-label={`Comment at ${timecode(c.frame, c.fps)}`}
              onClick={() => window.dispatchEvent(new CustomEvent("era-review-show", { detail: c }))}
              className={`absolute top-0 size-2 -translate-x-1/2 rounded-full ${c.resolved ? "bg-line-strong" : "bg-accent"}`}
              style={{ left: `${(c.frame / Math.max(1, total - 1)) * 100}%` }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => seek(frame - 1)} aria-label="Previous frame" className="grid size-9 place-items-center rounded-full hover:bg-raised"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} className="grid size-10 place-items-center rounded-full bg-ink text-bg">
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <button type="button" onClick={() => seek(frame + 1)} aria-label="Next frame" className="grid size-9 place-items-center rounded-full hover:bg-raised"><ChevronRight className="size-4" /></button>
          <span className="font-mono text-sm tabular-nums">{timecode(frame, fps)}</span>
          <span className="font-mono text-xs text-muted tabular-nums">/ {timecode(total, fps)} · {fps} fps</span>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {link.versions.length > 1 && (
              <>
                <select aria-label="Version" value={version} onChange={(e) => { setVersion(Number(e.target.value)); setShown(null); }} className="h-9 rounded-full border border-line-strong bg-bg px-3 text-sm">
                  {link.versions.map((v) => <option key={v.index} value={v.index}>{v.label}</option>)}
                </select>
                <button type="button" aria-pressed={compare !== null}
                  onClick={() => setCompare(compare === null ? (version > 0 ? version - 1 : 1) : null)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${compare !== null ? "border-ink bg-ink text-bg" : "border-line-strong"}`}>
                  <Columns2 className="size-4" aria-hidden /> Compare
                </button>
                {compare !== null && (
                  <select aria-label="Compare with" value={compare} onChange={(e) => setCompare(Number(e.target.value))} className="h-9 rounded-full border border-line-strong bg-bg px-3 text-sm">
                    {link.versions.filter((v) => v.index !== version).map((v) => <option key={v.index} value={v.index}>with {v.label}</option>)}
                  </select>
                )}
              </>
            )}
            {link.allow_download && (
              <a href={`${src(version)}&download=1`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-sm"><Download className="size-4" aria-hidden /> Download</a>
            )}
          </div>
        </div>
      </div>

      {/* composer */}
      {compare === null && (
        <div className="mt-3 rounded-2xl border border-line bg-surface p-3">
          <div className="flex items-center gap-2 text-sm">
            <MessageSquare className="size-4 text-muted" aria-hidden />
            <span className="text-muted">Comment at</span>
            <span className="font-mono tabular-nums">{timecode(frame, fps)}</span>
            <div className="ms-auto flex gap-1">
              <button type="button" aria-pressed={mode === "pin"} onClick={() => setMode(mode === "pin" ? "none" : "pin")} title="Drop a pin on the frame"
                className={`inline-flex h-8 items-center gap-1 rounded-full px-3 ${mode === "pin" ? "bg-ink text-bg" : "hover:bg-raised"}`}><MapPin className="size-4" aria-hidden /> Pin</button>
              <button type="button" aria-pressed={mode === "pen"} onClick={() => setMode(mode === "pen" ? "none" : "pen")} title="Draw on the frame"
                className={`inline-flex h-8 items-center gap-1 rounded-full px-3 ${mode === "pen" ? "bg-ink text-bg" : "hover:bg-raised"}`}><PenLine className="size-4" aria-hidden /> Draw</button>
              {(pin || strokes.length > 0) && (
                <button type="button" onClick={() => { setPin(null); setStrokes([]); }} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-muted hover:bg-raised"><X className="size-4" aria-hidden /> Clear</button>
              )}
            </div>
          </div>
          <div className="relative">
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={4000}
              placeholder={people.length ? `Leave a note for this frame. Type @ to mention ${people[0]}.` : "Leave a note for this frame."}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void post(); }}
              className="mt-2 w-full resize-none rounded-xl border border-line-strong bg-bg p-3 text-[0.9375rem]" />
            {mentionPick.length > 0 && (
              <div className="absolute bottom-full left-2 z-10 mb-1 flex flex-wrap gap-1 rounded-xl border border-line bg-bg p-1 shadow">
                {mentionPick.map((p) => (
                  <button key={p} type="button" onClick={() => setBody(body.replace(/@([\p{L}\p{N}]*)$/u, `@${p.split(/\s+/)[0]} `))} className="rounded-lg px-2 py-1 text-sm hover:bg-surface">@{p}</button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <button type="button" onClick={() => void post()} disabled={busy}
              className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Comment
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">Space plays and pauses · ← → step one frame (Shift: one second)</p>
        </div>
      )}
    </div>
  );
}

function Thread({ comments, version, api, name, canManage, onChange }: { comments: Comment[]; version: number; api: string; name: string; canManage: boolean; onChange: () => void }) {
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const mine = useMemo(() => myComments(), [comments]); // eslint-disable-line react-hooks/exhaustive-deps
  const roots = comments.filter((c) => c.version === version && !c.parent_id && (filter === "all" || !c.resolved)).sort((x, y) => x.frame - y.frame || x.created_at.localeCompare(y.created_at));
  const replies = (id: string) => comments.filter((c) => c.parent_id === id);

  async function resolve(c: Comment) {
    await fetch(`${api}/comments`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, resolved: !c.resolved, name }) }).catch(() => null);
    onChange();
  }
  async function remove(c: Comment) {
    if (!confirm("Delete this comment?")) return;
    await fetch(`${api}/comments`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, authorKey: browserKey() || null }) }).catch(() => null);
    onChange();
  }
  async function sendReply(parent: Comment) {
    if (!reply.trim()) return;
    const res = await fetch(`${api}/comments`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: parent.version, frame: parent.frame, fps: parent.fps, body: reply, name, authorKey: browserKey() || null, parentId: parent.id }),
    }).catch(() => null);
    if (res?.ok) {
      const j = (await res.json()) as { comment: Comment };
      rememberMine(j.comment.id);
      setReply("");
      setReplyTo(null);
      onChange();
    }
  }

  const openCount = comments.filter((c) => c.version === version && !c.parent_id && !c.resolved).length;
  const elsewhere = comments.filter((c) => c.version !== version && !c.parent_id).length;
  return (
    <aside className="min-w-0 rounded-2xl border border-line bg-surface lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
      <div className="sticky top-0 z-[1] flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <p className="font-medium">Comments</p>
        <span className="text-sm text-muted">{openCount} open</span>
        <div className="ms-auto flex rounded-full border border-line p-0.5 text-xs">
          {(["open", "all"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`rounded-full px-2.5 py-1 ${filter === f ? "bg-ink text-bg" : "text-muted"}`}>{f === "open" ? "Open" : "All"}</button>
          ))}
        </div>
      </div>
      {roots.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-muted">
          {filter === "open" ? "No open comments on this version." : "No comments on this version yet."}
          {elsewhere > 0 && <><br />{elsewhere} comment{elsewhere === 1 ? "" : "s"} on other versions: pick one from the version menu.</>}
        </p>
      )}
      <ul className="divide-y divide-line">
        {roots.map((c) => (
          <li key={c.id} className={`px-4 py-3 ${c.resolved ? "opacity-60" : ""}`}>
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("era-review-show", { detail: c }))} className="block w-full text-start">
              <p className="flex items-center gap-2 text-sm">
                <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-xs tabular-nums">{timecode(c.frame, c.fps)}</span>
                <span className="font-medium">{c.author_name}</span>
                {c.by_team && <span className="text-xs text-muted">team</span>}
                {(c.x !== null || c.drawing) && <MapPin className="size-3.5 text-accent-ink" aria-label="Has a pin or drawing" />}
              </p>
              {c.body && <p className="mt-1 whitespace-pre-wrap break-words text-[0.9375rem]">{c.body}</p>}
            </button>
            {replies(c.id).map((r) => (
              <div key={r.id} className="mt-2 border-s-2 border-line ps-3 text-sm">
                <p><span className="font-medium">{r.author_name}</span> <span className="text-muted">{new Date(r.created_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span></p>
                <p className="whitespace-pre-wrap break-words">{r.body}</p>
                {(mine.has(r.id) || canManage) && <button type="button" onClick={() => void remove(r)} className="text-xs text-muted hover:text-danger">Delete</button>}
              </div>
            ))}
            {replyTo === c.id ? (
              <div className="mt-2 flex gap-2">
                <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} placeholder="Reply" autoFocus
                  onKeyDown={(e) => { if (e.key === "Enter") void sendReply(c); }} className="h-9 min-w-0 flex-1 rounded-full border border-line-strong bg-bg px-3 text-sm" />
                <button type="button" onClick={() => void sendReply(c)} className="h-9 rounded-full bg-ink px-3 text-sm text-bg">Send</button>
              </div>
            ) : null}
            <div className="mt-2 flex gap-3 text-xs text-muted">
              <button type="button" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)} className="hover:text-ink">Reply</button>
              <button type="button" onClick={() => void resolve(c)} className="hover:text-ink">{c.resolved ? "Reopen" : "Resolve"}</button>
              {(mine.has(c.id) || canManage) && <button type="button" onClick={() => void remove(c)} className="inline-flex items-center gap-1 hover:text-danger"><Trash2 className="size-3" aria-hidden /> Delete</button>}
              {c.resolved && c.resolved_by && <span>Resolved by {c.resolved_by}</span>}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
