"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Download, Film, Link2, Loader2, MessageSquare, Plus, Upload, Wand2, X } from "lucide-react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import { HoverPlay } from "@/components/previews/CaptionPlayer";
import { SampleVideo, TemplateViews } from "@/components/previews/TemplateSample";
import { ColorField } from "@/components/ui/ColorField";
import { SpeedLine } from "@/components/ui/SpeedLine";
import { captionAnimations, captionFonts, captionHighlightColors, captionStyles, captionTextColors, fontName, templateFor, type CaptionStyleId } from "@/content/captions";
import { motionTypes, type MotionTypeId } from "@/content/motion";
import { cn } from "@/lib/cn";
import {
  DNA_MAX_REFERENCES,
  DNA_MIN_REFERENCES,
  blankDna,
  dnaAvoid,
  dnaBrief,
  dnaPacing,
  dnaProblems,
  dnaTransitions,
  dnaTypography,
  dnaZooms,
  type Dna,
  type DnaReference,
} from "@/lib/dna";
import { retentionPaces, retentionTechniques } from "@/lib/retention";
import { DnaBoot } from "./DnaBoot";
import { DnaDrop } from "./DnaDrop";
import { DnaHelix } from "./DnaHelix";
import { downloadDnaPdf } from "./downloadDna";
import { useDnaLibrary } from "./useDnaLibrary";
import { humanError } from "@/lib/ui/human-error";
import { dnaEnginesOn } from "@/lib/engines/client-flags";
import { dnaFromReferences, type Preset } from "@/lib/engines/styleclone";
import { measureReference } from "./measureReference";

const STEPS = [
  { id: "refs", label: "References" },
  { id: "captions", label: "Captions" },
  { id: "graphics", label: "Motion graphics" },
  { id: "style", label: "Style" },
  { id: "retention", label: "Retention" },
  { id: "save", label: "Save DNA" },
] as const;

/** A thumbnail per reference, keyed by what identifies it (files stay on this computer). */
const refKey = (r: Pick<DnaReference, "kind" | "name" | "url">) => `${r.kind}:${r.url ?? r.name}`;

function youTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12) || null;
    if (u.hostname.includes("youtube.com")) return u.searchParams.get("v") ?? (/\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname)?.[2] || null);
  } catch {}
  return null;
}

/** First good frame of a local video as a JPEG data URL, plus its duration. Nothing is uploaded. */
async function captureFrame(file: File): Promise<{ thumb: string | null; duration?: number }> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("load"));
      setTimeout(() => rej(new Error("timeout")), 8000);
    });
    const duration = Number.isFinite(v.duration) ? v.duration : undefined;
    v.currentTime = Math.min((duration ?? 2) * 0.3, 8);
    await new Promise<void>((res) => {
      const t = setTimeout(res, 3000);
      v.onseeked = () => (clearTimeout(t), res());
    });
    // Crop to the PDF frame (12:11) so the image fills it.
    const W = 480;
    const H = 440;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    const vw = v.videoWidth || W;
    const vh = v.videoHeight || H;
    const scale = Math.max(W / vw, H / vh);
    ctx.drawImage(v, (W - vw * scale) / 2, (H - vh * scale) / 2, vw * scale, vh * scale);
    return { thumb: c.toDataURL("image/jpeg", 0.82), duration: duration && duration > 0 ? Math.round(duration * 10) / 10 : undefined };
  } catch {
    return { thumb: null };
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}

const dataUrlBytes = (u: string) => Uint8Array.from(atob(u.split(",")[1] ?? ""), (ch) => ch.charCodeAt(0));

/** Era DNA studio: build, name and save a reusable editing profile. Opens with the DNA boot every time. */
export function DnaStudio() {
  const params = useSearchParams();
  const library = useDnaLibrary();
  const [booted, setBooted] = useState(false);
  const [dna, setDna] = useState<Dna>(() => blankDna(""));
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [save, setSave] = useState<{ status: "idle" | "saving" } | { status: "saved"; where: "account" | "device" } | { status: "error"; message: string }>({ status: "idle" });
  const topRef = useRef<HTMLDivElement>(null);

  // Open an existing profile (?id=…) once the library has loaded.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !library.ready) return;
    const id = params.get("id");
    const found = id ? library.entries.find((e) => e.dna.id === id) : null;
    opened.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load of the requested profile
    if (found) setDna(found.dna);
  }, [library.ready, library.entries, params]);

  const update = useCallback((fn: (d: Dna) => Dna) => {
    setDna((d) => fn(d));
    setSave((s) => (s.status === "saved" || s.status === "error" ? { status: "idle" } : s));
  }, []);

  const problems = useMemo(() => dnaProblems(dna), [dna]);
  const go = (i: number) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, i)));
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  async function saveDna() {
    if (problems.length || save.status === "saving") return;
    setSave({ status: "saving" });
    try {
      const final: Dna = { ...dna, name: dna.name.trim() };
      const bytes = final.references.map((r) => (thumbs[refKey(r)]?.startsWith("data:image/jpeg") ? dataUrlBytes(thumbs[refKey(r)]) : null));
      await downloadDnaPdf(final, bytes);
      const entry = await library.save(final);
      setSave({ status: "saved", where: entry.where });
    } catch (err) {
      setSave({ status: "error", message: humanError(err, "We couldn’t save your DNA. Try again.") });
    }
  }

  const loadFromPdf = (loaded: Dna) => {
    setDna(loaded);
    setStep(STEPS.length - 1);
    setSave({ status: "idle" });
  };

  return (
    <div data-dark-stage className="creators relative min-h-[calc(100svh-68px)] overflow-hidden">
      <DnaBoot onReveal={() => setBooted(true)} />
      <div aria-hidden className="pointer-events-none absolute inset-x-[-30%] top-[-50%] h-[80%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,90,31,0.22),transparent)] blur-2xl" />

      <div ref={topRef} className={cn("container-era relative scroll-mt-20 pb-24 pt-8 md:pt-12", booted ? "cr-rise" : "opacity-0")}>
        <Link href="/creators" className="inline-flex items-center gap-1.5 text-sm text-white/55 hover:text-white">
          <ArrowLeft className="size-4" aria-hidden /> Era for Creators
        </Link>

        <header className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs tracking-[0.2em] text-[#FF8A5C]">ERA DNA</p>
            <label htmlFor="dna-name" className="sr-only">DNA name</label>
            <input
              id="dna-name"
              value={dna.name}
              maxLength={60}
              onChange={(e) => update((d) => ({ ...d, name: e.target.value }))}
              placeholder="Name your DNA"
              className="mt-2 w-full bg-transparent font-display text-[clamp(2rem,5vw,3.5rem)] font-semibold leading-tight tracking-[-0.035em] text-white outline-none placeholder:text-white/25"
            />
            <p className="mt-1 text-sm text-white/50">Your reusable editing profile. Every project you pick it for starts from this.</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => { setDna(blankDna("")); setThumbs({}); setStep(0); setSave({ status: "idle" }); }} className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm text-white/80 hover:border-white/40">
              <Plus className="size-4" aria-hidden /> New
            </button>
          </div>
        </header>

        {/* Steps */}
        <nav aria-label="DNA steps" className="-mx-4 mt-8 overflow-x-auto px-4">
          <ol className="flex min-w-max gap-2">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={step === i ? "step" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                    step === i ? "border-white bg-white text-black" : "border-white/12 text-white/70 hover:border-white/35 hover:text-white",
                  )}
                >
                  <span className={cn("font-mono text-[11px]", step === i ? "text-[#FF5A1F]" : "text-white/40")}>0{i + 1}</span> {s.label}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            {step === 0 && <ReferencesStep dna={dna} update={update} thumbs={thumbs} setThumbs={setThumbs} />}
            {step === 1 && <CaptionsStep dna={dna} update={update} />}
            {step === 2 && <GraphicsStep dna={dna} update={update} />}
            {step === 3 && <StyleStep dna={dna} update={update} />}
            {step === 4 && <RetentionStep dna={dna} update={update} />}
            {step === 5 && (
              <SaveStep dna={dna} problems={problems} save={save} onSave={() => void saveDna()} onFix={(i) => go(i)} onLoad={loadFromPdf} onAgain={() => void downloadDnaPdf(dna, dna.references.map((r) => (thumbs[refKey(r)] ? dataUrlBytes(thumbs[refKey(r)]) : null)))} />
            )}

            <div className="mt-10 flex items-center justify-between border-t border-white/10 pt-6">
              <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-5 text-sm text-white/80 hover:border-white/40 disabled:opacity-30">
                <ArrowLeft className="size-4" aria-hidden /> Back
              </button>
              {step < STEPS.length - 1 && (
                <button type="button" onClick={() => go(step + 1)} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-black">
                  Next: {STEPS[step + 1].label} <ArrowRight className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <DnaPreviewCard dna={dna} problems={problems} save={save} onSave={() => (step === STEPS.length - 1 ? void saveDna() : go(STEPS.length - 1))} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

type StepProps = { dna: Dna; update: (fn: (d: Dna) => Dna) => void };

function StepHead({ n, title, lead }: { n: string; title: string; lead: string }) {
  return (
    <div className="mb-6">
      <p className="font-mono text-xs text-[#FF8A5C]">{n}</p>
      <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] md:text-3xl">{title}</h2>
      <p className="mt-2 max-w-2xl text-white/55">{lead}</p>
    </div>
  );
}

function Card({ selected, onClick, children, className, role = "radio" }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string; role?: "radio" | "checkbox" }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "relative rounded-2xl border p-4 text-left transition-colors",
        selected ? "border-[#FF5A1F] bg-[#FF5A1F]/[0.1] shadow-[0_0_0_1px_#FF5A1F]" : "border-white/10 bg-white/[0.02] hover:border-white/30",
        className,
      )}
    >
      {selected && <Check className="absolute right-3 top-3 size-4 text-[#FF8A5C]" aria-hidden />}
      {children}
    </button>
  );
}

// ── 01 References ─────────────────────────────────────────────────────────
function ReferencesStep({ dna, update, thumbs, setThumbs }: StepProps & { thumbs: Record<string, string>; setThumbs: React.Dispatch<React.SetStateAction<Record<string, string>>> }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(0);
  const room = DNA_MAX_REFERENCES - dna.references.length;
  // The files themselves, while this step is open, for the Style Cloner (they are never uploaded).
  const [files, setFiles] = useState<ReadonlyMap<string, File>>(() => new Map());
  const [matching, setMatching] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const cloner = dnaEnginesOn();
  const measurable = dna.references.filter((r) => files.has(refKey(r)));

  async function matchReferences() {
    setError(null);
    setMatched([]);
    try {
      const presets: Preset[] = [];
      for (const [i, r] of measurable.entries()) {
        setMatching(`Measuring ${i + 1} of ${measurable.length}…`);
        presets.push(await measureReference(files.get(refKey(r))!));
      }
      update((d) => dnaFromReferences(d, presets).dna);
      setMatched(dnaFromReferences(dna, presets).lines);
    } catch (err) {
      setError(humanError(err));
    } finally {
      setMatching(null);
    }
  }

  async function addFiles(list: FileList | null) {
    setError(null);
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name));
    if (!files.length) return setError("Drop video files (MP4, MOV, WebM).");
    if (files.length > room) setError(`Only ${DNA_MAX_REFERENCES} references fit — added the first ${Math.max(0, room)}.`);
    const take = files.slice(0, Math.max(0, room));
    setReading((n) => n + take.length);
    for (const f of take) {
      const { thumb, duration } = await captureFrame(f);
      const ref: DnaReference = { kind: "file", name: f.name.slice(0, 160), note: "", ...(duration ? { duration } : {}) };
      setFiles((m) => new Map(m).set(refKey(ref), f));
      update((d) => (d.references.length >= DNA_MAX_REFERENCES || d.references.some((r) => refKey(r) === refKey(ref)) ? d : { ...d, references: [...d.references, ref] }));
      if (thumb) setThumbs((t) => ({ ...t, [refKey(ref)]: thumb }));
      setReading((n) => n - 1);
    }
  }

  function addLink() {
    setError(null);
    let url: URL;
    try {
      url = new URL(link.trim().startsWith("http") ? link.trim() : `https://${link.trim()}`);
    } catch {
      return setError("That doesn’t look like a link. Paste the full address of the video.");
    }
    if (room <= 0) return setError(`You already have ${DNA_MAX_REFERENCES} references.`);
    const yt = youTubeId(url.href);
    const ref: DnaReference = { kind: "link", name: `${url.hostname.replace(/^www\./, "")}${url.pathname.length > 1 ? url.pathname.slice(0, 40) : ""}`.slice(0, 160), url: url.href.slice(0, 500), note: "" };
    if (dna.references.some((r) => refKey(r) === refKey(ref))) return setError("That link is already in your references.");
    update((d) => ({ ...d, references: [...d.references, ref] }));
    if (yt) setThumbs((t) => ({ ...t, [refKey(ref)]: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` }));
    setLink("");
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void addFiles(e.dataTransfer.files);
  };

  return (
    <section aria-labelledby="refs-title">
      <StepHead n="01" title="Edits you love" lead={`Add ${DNA_MIN_REFERENCES}–${DNA_MAX_REFERENCES} edits you want yours to feel like — your own best work or anyone else’s. Say what you love about each one.`} />
      <h2 id="refs-title" className="sr-only">References</h2>

      <div className="grid gap-4 md:grid-cols-2">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition-colors", over ? "border-[#FF8A5C] bg-[#FF5A1F]/15" : "border-white/20 bg-white/[0.02]")}
        >
          <Film className="size-6 text-[#FF8A5C]" aria-hidden />
          <p className="mt-3 font-medium">Drop video files</p>
          <p className="mt-1 text-xs text-white/50">They stay on your computer — Era keeps the name and one frame for your PDF.</p>
          <button type="button" disabled={room <= 0} onClick={() => input.current?.click()} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-sm hover:border-white/50 disabled:opacity-40">
            <Upload className="size-4" aria-hidden /> Choose videos
          </button>
          <label htmlFor={`${id}-files`} className="sr-only">Choose reference videos</label>
          <input id={`${id}-files`} ref={input} type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addLink();
          }}
          className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/[0.02] p-5"
        >
          <label htmlFor={`${id}-link`} className="flex items-center gap-2 font-medium">
            <Link2 className="size-4 text-[#FF8A5C]" aria-hidden /> Add a link
          </label>
          <p className="mt-1 text-xs text-white/50">YouTube, TikTok, Instagram, Vimeo, Drive — any edit online.</p>
          <div className="mt-4 flex gap-2">
            <input id={`${id}-link`} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtube.com/watch?v=…" className="h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm outline-none placeholder:text-white/30 focus:border-[#FF8A5C]" />
            <button type="submit" disabled={!link.trim() || room <= 0} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40">
              <Plus className="size-4" aria-hidden /> Add
            </button>
          </div>
        </form>
      </div>
      <div aria-live="polite">{error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}</div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-white/60">
          <span className={cn("font-mono", dna.references.length >= DNA_MIN_REFERENCES ? "text-[#FF8A5C]" : "text-white")}>{dna.references.length}</span> of {DNA_MAX_REFERENCES} · at least {DNA_MIN_REFERENCES}
        </p>
        {reading > 0 && <p className="flex items-center gap-2 text-xs text-white/50"><Loader2 className="size-3.5 animate-spin" aria-hidden /> Reading {reading} video{reading > 1 ? "s" : ""}…</p>}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full rounded-full bg-[#FF5A1F] transition-[width] duration-500" style={{ width: `${(Math.min(dna.references.length, DNA_MAX_REFERENCES) / DNA_MAX_REFERENCES) * 100}%` }} />
      </div>

      {cloner && measurable.length > 0 && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
          <button type="button" onClick={() => void matchReferences()} disabled={Boolean(matching)}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FF5A1F] px-4 text-sm font-medium text-white disabled:opacity-60">
            {matching ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}
            {matching ?? `Match my DNA to ${measurable.length === 1 ? "this video" : `these ${measurable.length} videos`}`}
          </button>
          <p className="mt-2 text-xs text-white/50">Measured on this device: pacing, zooms, colours and caption highlight. You can change all of it in the next steps.</p>
          {matched.length > 0 && <ul className="mt-2 space-y-1 text-xs text-white/75">{matched.map((l) => <li key={l}>{l}</li>)}</ul>}
        </div>
      )}

      <ul className="mt-5 grid gap-3">
        {dna.references.map((r, i) => {
          const thumb = thumbs[refKey(r)];
          return (
            <li key={refKey(r)} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <div className="relative aspect-[12/11] w-24 shrink-0 overflow-hidden rounded-xl bg-[#11131A] sm:w-28">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local frame or YouTube thumbnail
                  <img src={thumb} alt="" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center text-white/30">{r.kind === "link" ? <Link2 className="size-5" aria-hidden /> : <Film className="size-5" aria-hidden />}</div>
                )}
                <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 font-mono text-[10px]">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-medium">{r.kind === "link" && r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="hover:underline">{r.name}</a> : r.name}</p>
                  <button type="button" onClick={() => update((d) => ({ ...d, references: d.references.filter((x) => refKey(x) !== refKey(r)) }))} aria-label={`Remove ${r.name}`} className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-white/45 hover:bg-white/10 hover:text-white">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
                <p className="text-xs text-white/40">{r.kind === "link" ? "Link" : "Video file"}{r.duration ? ` · ${Math.floor(r.duration / 60)}:${String(Math.round(r.duration % 60)).padStart(2, "0")}` : ""}</p>
                <label className="sr-only" htmlFor={`${id}-note-${i}`}>What you love about it</label>
                <input
                  id={`${id}-note-${i}`}
                  value={r.note}
                  maxLength={240}
                  onChange={(e) => update((d) => ({ ...d, references: d.references.map((x) => (refKey(x) === refKey(r) ? { ...x, note: e.target.value } : x)) }))}
                  placeholder="What you love about it — e.g. the punch-ins on every key line"
                  className="mt-2 h-9 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 text-sm outline-none placeholder:text-white/30 focus:border-[#FF8A5C]"
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ── 02 Captions ──────────────────────────────────────────────────────────
function CaptionsStep({ dna, update }: StepProps) {
  const c = dna.captions;
  const set = (patch: Partial<Dna["captions"]>) => update((d) => ({ ...d, captions: { ...d.captions, ...patch } }));
  // Templates start from their own colours and animation; all of it stays editable below.
  const pickStyle = (style: CaptionStyleId) => {
    const tpl = templateFor(style);
    set(tpl ? { style, text: tpl.textColor, highlight: tpl.highlightColor, animation: tpl.animation } : { style });
  };
  const styleName = captionStyles.find((s) => s.id === c.style)?.name ?? "";
  const look: CaptionLook = { style: c.style, animation: c.animation, textColor: c.text, highlightColor: c.highlight, size: "m", position: "middle", wordsPerLine: "few", speed: c.speed, font: c.font };
  const tpl = templateFor(c.style);
  return (
    <section>
      <StepHead n="02" title="Captions" lead="How your words look and move. Templates open on their sample edit; your version plays your choices live." />
      <TemplateViews tone="dark" template={templateFor(c.style)} name={styleName} look={look} editKey={[c.animation, c.text, c.highlight, c.speed, c.font].join("|")}>
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(120%_90%_at_30%_20%,#26324f,#090a0e)]" style={{ aspectRatio: "16 / 7" }}>
          <CaptionPreview className="absolute inset-0" look={look} />
        </div>
      </TemplateViews>

      <h3 className="mt-8 t-label text-white/50">Templates · sample edits</h3>
      <div role="radiogroup" aria-label="Caption templates" className="mt-3 grid gap-2 sm:grid-cols-3">
        {captionStyles
          .filter((s) => s.template)
          .map((s) => {
            const tpl = templateFor(s.id)!;
            return (
              <Card key={s.id} selected={c.style === s.id} onClick={() => pickStyle(s.id)} className="overflow-hidden p-0">
                <HoverPlay as="span" active={c.style === s.id} className="relative block aspect-video bg-black">
                  {(playing) => <SampleVideo key={tpl.sample.src} sample={tpl.sample} playing={playing} decorative />}
                </HoverPlay>
                <span className="block p-3">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                    {s.name}
                    <span className="rounded-full bg-[#2563EB]/25 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-[#60A5FA]">Template</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-white/45">{s.bestFor}</span>
                  <span className="mt-2 flex gap-1" aria-hidden>
                    <span className="size-3 rounded-full ring-1 ring-white/20" style={{ background: tpl.textColor }} />
                    <span className="size-3 rounded-full ring-1 ring-white/20" style={{ background: tpl.highlightColor }} />
                  </span>
                </span>
              </Card>
            );
          })}
      </div>

      <h3 className="mt-8 t-label text-white/50">Style</h3>
      <div role="radiogroup" aria-label="Caption style" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {captionStyles
          .filter((s) => !s.template)
          .map((s) => (
            <Card key={s.id} selected={c.style === s.id} onClick={() => pickStyle(s.id)} className="p-3">
              <span className="block text-sm font-medium">{s.name}</span>
              <span className="mt-0.5 block text-xs text-white/45">{s.bestFor}</span>
            </Card>
          ))}
      </div>

      <h3 className="mt-8 t-label text-white/50">Animation</h3>
      <div role="radiogroup" aria-label="Caption animation" className="mt-3 flex flex-wrap gap-2">
        {captionAnimations.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={c.animation === a.id} title={a.description} onClick={() => set({ animation: a.id })} className={cn("h-9 rounded-full border px-3.5 text-sm", c.animation === a.id ? "border-white bg-white text-black" : "border-white/15 text-white/75 hover:border-white/40")}>
            {a.name}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <ColorField label="Text colour" value={c.text} onChange={(text) => set({ text })} />
          <Presets colors={captionTextColors} value={c.text} onPick={(text) => set({ text })} label="text" />
        </div>
        <div>
          <ColorField label="Highlight colour" value={c.highlight} onChange={(highlight) => set({ highlight })} />
          <Presets colors={[...captionHighlightColors, "#FF5A1F"]} value={c.highlight} onPick={(highlight) => set({ highlight })} label="highlight" />
        </div>
      </div>
      <h3 className="mt-8 t-label text-white/50">Font</h3>
      <div role="radiogroup" aria-label="Caption font" className="mt-3 flex flex-wrap gap-2">
        {captionFonts.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={c.font === f.id}
            onClick={() => set({ font: f.id })}
            // Each name is set in its own face, so the choice is visible before it's made.
            style={{ fontFamily: f.family || undefined }}
            className={cn("h-10 rounded-full border px-4 text-[15px]", c.font === f.id ? "border-white bg-white text-black" : "border-white/15 text-white/80 hover:border-white/40")}
          >
            {f.id === "auto" && tpl ? `Original · ${tpl.fonts.map(fontName).join(" + ")}` : f.name}
          </button>
        ))}
      </div>
      <SpeedLine className="mt-8" value={c.speed} onChange={(speed) => set({ speed })} />
    </section>
  );
}

function Presets({ colors, value, onPick, label }: { colors: readonly string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="mt-3 flex gap-2">
      {[...new Set(colors)].map((col) => (
        <button key={col} type="button" onClick={() => onPick(col)} aria-label={`Use ${col} for ${label}`} aria-pressed={value.toUpperCase() === col.toUpperCase()} className={cn("size-7 rounded-full ring-1 ring-white/20 transition-transform hover:scale-110", value.toUpperCase() === col.toUpperCase() && "ring-2 ring-white")} style={{ background: col }} />
      ))}
    </div>
  );
}

// ── 03 Motion graphics ───────────────────────────────────────────────────
const SLOT_NAMES = ["Primary", "Secondary", "Background", "Highlight"];

function GraphicsStep({ dna, update }: StepProps) {
  const toggle = (id: MotionTypeId) =>
    update((d) => {
      const has = d.graphics.types.includes(id);
      if (has && d.graphics.types.length === 1) return d;
      const types = (["type1", "type2", "type3"] as const).filter((t) => (t === id ? !has : d.graphics.types.includes(t)));
      return { ...d, graphics: { ...d.graphics, types } };
    });
  const setColor = (t: MotionTypeId, i: number, hex: string) =>
    update((d) => {
      const next = [...d.graphics.palettes[t]] as [string, string, string, string];
      next[i] = hex;
      return { ...d, graphics: { ...d.graphics, palettes: { ...d.graphics.palettes, [t]: next } } };
    });

  return (
    <section>
      <StepHead n="03" title="Motion graphics" lead="Choose the types of graphics you use, and the four colours for each — so pop-ups, full motion and hybrid edits all stay on-brand." />
      <div role="group" aria-label="Motion graphics types" className="grid gap-3 sm:grid-cols-3">
        {motionTypes.map((m) => (
          <Card key={m.id} role="checkbox" selected={dna.graphics.types.includes(m.id)} onClick={() => toggle(m.id)}>
            <span className="font-mono text-xs text-[#FF8A5C]">{m.code}</span>
            <span className="mt-1 block font-medium">{m.name}</span>
            <span className="mt-1 block text-xs text-white/50">{m.summary}</span>
          </Card>
        ))}
      </div>
      <p className="mt-2 text-xs text-white/40">At least one type stays selected.</p>

      <div className="mt-8 grid gap-4">
        {dna.graphics.types.map((t) => {
          const m = motionTypes.find((x) => x.id === t)!;
          return (
            <div key={t} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{m.code} · {m.name} colours</p>
                <div className="flex overflow-hidden rounded-full ring-1 ring-white/15" aria-hidden>
                  {dna.graphics.palettes[t].map((c, i) => <span key={i} className="h-5 w-8" style={{ background: c }} />)}
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {dna.graphics.palettes[t].map((c, i) => (
                  <ColorField key={i} label={SLOT_NAMES[i]} value={c} onChange={(hex) => setColor(t, i, hex)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── 04 Style ─────────────────────────────────────────────────────────────
const typeSample: Record<string, string> = {
  grotesk: "font-display font-extrabold tracking-[-0.04em]",
  editorial: "font-serif italic",
  mono: "font-mono",
  rounded: "font-display font-semibold tracking-tight",
  condensed: "font-display font-bold uppercase tracking-[-0.02em] [font-stretch:condensed]",
};

function StyleStep({ dna, update }: StepProps) {
  const s = dna.style;
  const set = (patch: Partial<Dna["style"]>) => update((d) => ({ ...d, style: { ...d.style, ...patch } }));
  return (
    <section>
      <StepHead n="04" title="How it moves" lead="Animation pacing, transitions, typography and zooms — the feel of your edits." />
      <h3 className="t-label text-white/50">Animation pacing</h3>
      <div role="radiogroup" aria-label="Animation pacing" className="mt-3 grid gap-3 sm:grid-cols-3">
        {dnaPacing.map((p) => (
          <Card key={p.id} selected={s.pacing === p.id} onClick={() => set({ pacing: p.id })}>
            <span className="block font-medium">{p.name}</span>
            <span className="mt-1 block text-xs text-white/50">{p.hint}</span>
            <span aria-hidden className="mt-3 flex h-1.5 gap-1">
              {Array.from({ length: p.id === "calm" ? 3 : p.id === "balanced" ? 5 : 8 }, (_, i) => <span key={i} className="flex-1 rounded-full bg-[#FF5A1F]/70" />)}
            </span>
          </Card>
        ))}
      </div>

      <h3 className="mt-8 t-label text-white/50">Transitions</h3>
      <div role="group" aria-label="Transitions" className="mt-3 flex flex-wrap gap-2">
        {dnaTransitions.map((t) => {
          const on = s.transitions.includes(t.id);
          return (
            <button key={t.id} type="button" role="checkbox" aria-checked={on} title={t.hint} onClick={() => set({ transitions: dnaTransitions.map((x) => x.id).filter((x) => (x === t.id ? !on : s.transitions.includes(x))) })} className={cn("h-9 rounded-full border px-3.5 text-sm", on ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-[#12110F]" : "border-white/15 text-white/70 hover:border-white/40")}>
              {on && <Check className="-ml-0.5 mr-1 inline size-3.5" aria-hidden />}
              {t.name}
            </button>
          );
        })}
      </div>

      <h3 className="mt-8 t-label text-white/50">Typography</h3>
      <div role="radiogroup" aria-label="Typography" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {dnaTypography.map((t) => (
          <Card key={t.id} selected={s.typography === t.id} onClick={() => set({ typography: t.id })}>
            <span aria-hidden className={cn("block text-3xl leading-none", typeSample[t.id])}>Aa</span>
            <span className="mt-3 block text-sm font-medium">{t.name}</span>
            <span className="mt-0.5 block text-xs text-white/45">{t.hint}</span>
          </Card>
        ))}
      </div>

      <h3 className="mt-8 t-label text-white/50">Zooms</h3>
      <div role="radiogroup" aria-label="Zooms" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {dnaZooms.map((z) => (
          <Card key={z.id} selected={s.zooms === z.id} onClick={() => set({ zooms: z.id })}>
            <span className="block text-sm font-medium">{z.name}</span>
            <span className="mt-1 block text-xs text-white/45">{z.hint}</span>
          </Card>
        ))}
      </div>
    </section>
  );
}

// ── 05 Retention & never-do ──────────────────────────────────────────────
function RetentionStep({ dna, update }: StepProps) {
  const r = dna.retention;
  const setTechniques = (ids: string[]) => update((d) => ({ ...d, retention: { ...d.retention, techniques: retentionTechniques.map((t) => t.id).filter((x) => ids.includes(x)) } }));
  return (
    <section>
      <StepHead n="05" title="Retention & never-do" lead="How hard to fight for attention, and the things that should never appear in your edits." />
      <h3 className="t-label text-white/50">Retention pacing</h3>
      <div role="radiogroup" aria-label="Retention pacing" className="mt-3 grid gap-3 sm:grid-cols-3">
        {retentionPaces.map((p) => (
          <Card key={p.id} selected={r.pace === p.id} onClick={() => update((d) => ({ ...d, retention: { ...d.retention, pace: p.id } }))}>
            <span className="block font-medium">{p.name}</span>
            <span className="mt-1 block text-xs text-white/50">{p.hint}</span>
          </Card>
        ))}
      </div>

      <h3 className="mt-8 t-label text-white/50">Techniques</h3>
      <div role="group" aria-label="Retention techniques" className="mt-3 grid gap-2 sm:grid-cols-2">
        {retentionTechniques.map((t) => {
          const on = r.techniques.includes(t.id);
          return (
            <button key={t.id} type="button" role="checkbox" aria-checked={on} onClick={() => setTechniques(on ? r.techniques.filter((x) => x !== t.id) : [...r.techniques, t.id])} className={cn("flex items-start gap-3 rounded-xl border p-3 text-left", on ? "border-[#FF5A1F]/70 bg-[#FF5A1F]/[0.08]" : "border-white/10 hover:border-white/30")}>
              <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-[#FF5A1F] bg-[#FF5A1F]" : "border-white/30")}>{on && <Check className="size-3" aria-hidden />}</span>
              <span>
                <span className="block text-sm font-medium">{t.name}</span>
                <span className="mt-0.5 block text-xs text-white/50">{t.what}</span>
              </span>
            </button>
          );
        })}
      </div>

      <h3 className="mt-8 t-label text-white/50">Never do this</h3>
      <div role="group" aria-label="Things to avoid" className="mt-3 flex flex-wrap gap-2">
        {dnaAvoid.map((a) => {
          const on = dna.avoid.includes(a.id);
          return (
            <button key={a.id} type="button" role="checkbox" aria-checked={on} title={a.hint} onClick={() => update((d) => ({ ...d, avoid: dnaAvoid.map((x) => x.id).filter((x) => (x === a.id ? !on : d.avoid.includes(x))) }))} className={cn("h-9 rounded-full border px-3.5 text-sm", on ? "border-danger/70 bg-danger/15 text-white" : "border-white/15 text-white/70 hover:border-white/40")}>
              {on && <X className="-ml-0.5 mr-1 inline size-3.5" aria-hidden />}
              {a.name}
            </button>
          );
        })}
      </div>

      <label htmlFor="dna-notes" className="mt-8 block t-label text-white/50">Anything else your editor should know</label>
      <textarea
        id="dna-notes"
        rows={4}
        maxLength={1200}
        value={dna.notes}
        onChange={(e) => update((d) => ({ ...d, notes: e.target.value }))}
        placeholder="e.g. Never cover faces with graphics. Logo bottom-right in the last 2 seconds."
        className="mt-3 w-full resize-y rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[#FF8A5C]"
      />
    </section>
  );
}

// ── 06 Save ──────────────────────────────────────────────────────────────
function SaveStep({
  dna,
  problems,
  save,
  onSave,
  onFix,
  onLoad,
  onAgain,
}: {
  dna: Dna;
  problems: string[];
  save: { status: "idle" | "saving" } | { status: "saved"; where: "account" | "device" } | { status: "error"; message: string };
  onSave: () => void;
  onFix: (step: number) => void;
  onLoad: (dna: Dna) => void;
  onAgain: () => void;
}) {
  const brief = useMemo(() => dnaBrief({ ...dna, name: dna.name.trim() || "Untitled" }), [dna]);
  return (
    <section>
      <StepHead n="06" title="Save your DNA" lead="Saving downloads your DNA as a PDF and keeps it on your account. To reuse it anywhere, drop the PDF into Era for Creators." />

      {save.status === "saved" ? (
        <div className="relative overflow-hidden rounded-[24px] border border-[#FF5A1F]/50 bg-[#FF5A1F]/[0.08] p-6 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FF5A1F]"><Check className="size-6" aria-hidden /></span>
          <p className="mt-4 font-display text-2xl font-semibold">“{dna.name.trim()}” is saved</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/60">
            The PDF is in your downloads, and the profile is {save.where === "account" ? "on your account" : "on this device"} and set as your active DNA.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onAgain} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-sm hover:border-white/50">
              <Download className="size-4" aria-hidden /> Download PDF again
            </button>
            <Link href={`/chat?dna=${encodeURIComponent(dna.id)}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black">
              <MessageSquare className="size-4" aria-hidden /> Chat with this DNA
            </Link>
            <Link href={`/create?dna=${encodeURIComponent(dna.id)}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FF5A1F] px-5 text-sm font-medium text-[#12110F]">
              <Wand2 className="size-4" aria-hidden /> Create with this DNA
            </Link>
            <Link href="/creators#my-dna" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-sm hover:border-white/50">
              Go to my DNA <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      ) : (
        <>
          {problems.length > 0 ? (
            <ul className="grid gap-2">
              {problems.map((p) => (
                <li key={p} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm">
                  <span>{p}</span>
                  <button type="button" onClick={() => onFix(/reference/i.test(p) || /name/i.test(p) ? 0 : /type/i.test(p) ? 2 : 0)} className="shrink-0 text-[#FF8A5C] underline underline-offset-4">Fix</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/[0.08] px-4 py-3 text-sm"><Check className="size-4 text-[#FF8A5C]" aria-hidden /> Everything’s set. Your DNA is ready to save.</p>
          )}
          <button
            type="button"
            onClick={onSave}
            disabled={problems.length > 0 || save.status === "saving"}
            className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-[#FF5A1F] px-8 text-base font-semibold text-[#12110F] shadow-[0_16px_50px_-16px_#FF5A1F] transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-40 sm:w-auto"
          >
            {save.status === "saving" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Download className="size-5" aria-hidden />} SAVE DNA
          </button>
          {save.status === "error" && <p role="alert" className="mt-3 text-sm text-danger">{save.message}</p>}
        </>
      )}

      <details className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-sm">
        <summary className="cursor-pointer font-medium">The brief inside your PDF</summary>
        <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed text-white/70">{brief}</pre>
      </details>

      <div className="mt-8">
        <p className="t-label text-white/50">Have a DNA PDF already?</p>
        <DnaDrop compact className="mt-3" onLoaded={onLoad} />
      </div>
    </section>
  );
}

// ── Live card ────────────────────────────────────────────────────────────
function DnaPreviewCard({ dna, problems, save, onSave }: { dna: Dna; problems: string[]; save: { status: string }; onSave: () => void }) {
  const first = dna.graphics.types[0];
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[linear-gradient(160deg,#10131C,#06070A)] p-5 shadow-[0_30px_100px_-40px_rgba(255,90,31,0.55)]">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] tracking-[0.2em] text-[#FF8A5C]">ERA DNA</p>
        <span className="font-mono text-[11px] text-white/40">v{dna.v}</span>
      </div>
      <p className={cn("mt-2 truncate font-display text-xl font-semibold tracking-[-0.02em]", !dna.name.trim() && "text-white/30")}>{dna.name.trim() || "Untitled DNA"}</p>
      <div className="mt-3 flex justify-center">
        <DnaHelix rows={8} pitch={17} radius={78} bar={7.5} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-1.5 text-xs">
        {[
          ["References", `${dna.references.length}/${DNA_MAX_REFERENCES}`],
          ["Captions", captionStyles.find((s) => s.id === dna.captions.style)?.name ?? ""],
          ["Pacing", dnaPacing.find((p) => p.id === dna.style.pacing)?.name ?? ""],
          ["Retention", retentionPaces.find((p) => p.id === dna.retention.pace)?.name ?? ""],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-white/[0.04] px-2.5 py-1.5">
            <dt className="text-white/40">{k}</dt>
            <dd className="mt-0.5 truncate font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center gap-2">
        <span className="t-label text-white/40">Captions</span>
        <span className="size-4 rounded-full ring-1 ring-white/20" style={{ background: dna.captions.text }} />
        <span className="size-4 rounded-full ring-1 ring-white/20" style={{ background: dna.captions.highlight }} />
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {dna.graphics.palettes[first].map((c, i) => <span key={i} className="h-6 flex-1 rounded-md ring-1 ring-white/10" style={{ background: c }} />)}
      </div>
      <button type="button" onClick={onSave} disabled={save.status === "saving"} className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black disabled:opacity-50">
        {save.status === "saving" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : save.status === "saved" ? <Check className="size-4" aria-hidden /> : <Download className="size-4" aria-hidden />}
        {save.status === "saved" ? "Saved" : "SAVE DNA"}
      </button>
      <p className="mt-2 text-center text-[11px] text-white/40">{problems.length ? problems[0] : "Ready to save — downloads your DNA PDF."}</p>
    </div>
  );
}
