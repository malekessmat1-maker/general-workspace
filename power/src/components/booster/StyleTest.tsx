"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Image as ImageIcon, Loader2, PlayCircle, Volume2, VolumeX } from "lucide-react";
import { CAPTION_STYLES, EDIT_LEVELS, MOTION_TYPES, CUSTOM, isYouTubeUrl, optionName } from "@/lib/styleOptions";
import { CaptionPreview } from "./previews/CaptionPreview";
import { MotionPreview } from "./previews/MotionPreview";
import { AnimationPreview } from "./previews/AnimationPreview";
import { mediaUrl } from "@/lib/media";
import { StyleImages, type StyleImageItem } from "./StyleImages";

type Step = "editing" | "captions" | "motion" | "sfx" | "animations" | "brand" | "references";

const STEP_LABEL: Record<Step, string> = {
  editing: "Editing level",
  captions: "Captions",
  motion: "Motion graphics",
  sfx: "Sound effects",
  animations: "Animations",
  brand: "Brand visuals (optional)",
  references: "References",
};

/** A short synthesized whoosh + hit, so the client can hear what "sound effects" means. */
function playSfxDemo() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ac = new Ctx();
    const t = ac.currentTime;
    const noise = ac.createBuffer(1, ac.sampleRate * 0.7, ac.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = noise;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(4000, t + 0.55);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t);
    const osc = ac.createOscillator();
    const og = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t + 0.6);
    osc.frequency.exponentialRampToValueAtTime(40, t + 1.1);
    og.gain.setValueAtTime(0.0001, t + 0.58);
    og.gain.exponentialRampToValueAtTime(0.9, t + 0.62);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    osc.connect(og).connect(ac.destination);
    osc.start(t + 0.58);
    osc.stop(t + 1.25);
    setTimeout(() => void ac.close(), 1600);
  } catch {}
}

interface Draft {
  editing: string | null;
  captions: string | null;
  motion: string | null;
  animations: boolean | null;
  sfx: boolean | null;
  notes: { editing: string; captions: string; motion: string; extra: string };
  refMode: "images" | "links" | null;
  links: string;
}

const STEP_TITLE: Record<Step, { t: string; s: string }> = {
  editing: { t: "Pick your editing level", s: "Three cuts of the same interview. Each one loops, so watch them and tap the level you want for your videos." },
  captions: { t: "Pick your captions", s: "Tap the style you like most. None of them right? Choose Custom." },
  motion: { t: "Pick your motion graphics", s: "Three levels of on-screen graphics. Each example loops so you can compare." },
  sfx: { t: "Do you want sound effects?", s: "Whooshes on transitions, hits on key words, pops on graphics. Tap “Hear an example” to listen." },
  brand: { t: "Upload your brand visuals", s: "Optional — your logo, brand colours, fonts or brand images, so every edit looks like you. No brand assets yet? Just continue." },
  animations: { t: "Do you want animations?", s: "Blender 3D animation — objects, logos and scenes built and animated in 3D. Here's an example we made." },
  references: { t: "Show us what you like", s: "Upload reference images, or paste YouTube links to videos whose style you love." },
};

export function StyleTest({
  projectId,
  hasAnimations,
  refImageCount,
  images = [],
}: {
  projectId: string;
  hasAnimations: boolean;
  /** Reference images uploaded earlier through file storage (older portals). */
  refImageCount: number;
  images?: StyleImageItem[];
}) {
  const router = useRouter();
  const steps: Step[] = ["editing", "captions", "motion", "sfx", "animations", "brand", "references"];
  const key = `booster-style-${projectId}`;
  const [i, setI] = useState(0);
  const [d, setD] = useState<Draft>({ editing: null, captions: null, motion: null, animations: null, sfx: null, notes: { editing: "", captions: "", motion: "", extra: "" }, refMode: null, links: "" });
  const [brandCount, setBrandCount] = useState(images.filter((x) => x.kind === "brand").length);
  const [refCount, setRefCount] = useState(images.filter((x) => x.kind === "reference").length);
  const onBrand = useCallback((n: number) => setBrandCount(n), []);
  const onRef = useCallback((n: number) => setRefCount(n), []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Keep the draft if they refresh mid-test.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) setD((cur) => ({ ...cur, ...JSON.parse(saved) }));
    } catch {}
  }, [key]);
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(d));
    } catch {}
  }, [key, d]);

  const step = steps[i];
  const links = d.links.split(/\s+/).map((l) => l.trim()).filter(Boolean);
  const badLink = links.find((l) => !isYouTubeUrl(l));
  const notes = d.notes ?? { editing: "", captions: "", motion: "", extra: "" };
  const described = (v: string | null, note: string) => !!v && (v !== CUSTOM || note.trim().length >= 10);
  const canNext =
    step === "editing"
      ? described(d.editing, notes.editing)
      : step === "captions"
        ? described(d.captions, notes.captions)
        : step === "motion"
          ? described(d.motion, notes.motion)
          : step === "sfx"
            ? d.sfx !== null
            : step === "animations"
              ? d.animations !== null
              : step === "brand"
                ? true
                : d.refMode === "images"
                  ? refCount + refImageCount > 0
                  : d.refMode === "links"
                    ? links.length > 0 && !badLink
                    : false;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/booster/${projectId}/style-test`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        editingLevel: d.editing,
        captions: d.captions,
        motionGraphics: d.motion,
        animations: d.animations,
        sfx: d.sfx,
        customNotes: notes,
        referenceMode: d.refMode,
        referenceLinks: d.refMode === "links" ? links : [],
      }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError((await r?.json().catch(() => null))?.error ?? "Couldn't save your style test. Please try again.");
    try {
      sessionStorage.removeItem(key);
    } catch {}
    router.refresh();
  };

  const next = () => (i < steps.length - 1 ? (setI(i + 1), window.scrollTo({ top: 0, behavior: "smooth" })) : submit());

  return (
    <div className="rounded-[28px] bg-white p-5 hairline sm:p-8">
      {/* Stepper */}
      <ol className="mb-8 flex gap-2" aria-label="Style test steps">
        {steps.map((s, n) => (
          <li key={s} className="flex-1">
            <button
              type="button"
              disabled={n > i}
              onClick={() => setI(n)}
              className="w-full text-left disabled:cursor-default"
              aria-current={n === i ? "step" : undefined}
            >
              <span className={`block h-1.5 rounded-full transition-colors duration-500 ${n < i ? "bg-ink" : n === i ? "bg-crimson" : "bg-mist"}`} />
              <span className={`mt-2 hidden font-mono text-[10px] uppercase tracking-[0.14em] sm:block ${n === i ? "text-ink" : "text-stone"}`}>
                {String(n + 1).padStart(2, "0")} · {STEP_LABEL[s]}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div key={step} className="animate-[stepIn_0.6s_cubic-bezier(0.16,1,0.3,1)]">
        <p className="eyebrow">Style test · step {i + 1} of {steps.length}</p>
        <h2 className="display mt-2 text-[32px] sm:text-[44px]">{STEP_TITLE[step].t}</h2>
        <p className="mt-2 max-w-xl text-[14px] text-stone">{STEP_TITLE[step].s}</p>

        {step === "editing" && (
          <div role="radiogroup" aria-label="Editing level" className="mt-7 grid gap-4 md:grid-cols-2">
            {[...EDIT_LEVELS.map((l) => ({ ...l, name: `${l.name} — ${l.tagline}` })), { id: CUSTOM, name: "Custom", note: "None of these — describe your own", loop: "", poster: "" }].map((o) => (
              <OptionCard key={o.id} selected={d.editing === o.id} onSelect={() => setD({ ...d, editing: o.id })} name={o.name} note={o.note} large>
                {o.loop ? (
                  <video poster={o.poster} muted loop autoPlay playsInline preload="metadata" aria-hidden="true" className="aspect-video w-full bg-char object-cover">
                    <source src={mediaUrl(o.loop)} type="video/mp4" />
                    <source src={mediaUrl(o.loop.replace(/\.mp4$/, ".webm"))} type="video/webm" />
                  </video>
                ) : (
                  <div className="grid aspect-video w-full place-items-center bg-paper text-[13px] text-stone">Tell us what you have in mind</div>
                )}
              </OptionCard>
            ))}
          </div>
        )}

        {step === "editing" && d.editing === CUSTOM && (
          <CustomNote
            label="Describe the editing you want"
            value={notes.editing}
            onChange={(v) => setD({ ...d, notes: { ...notes, editing: v } })}
          />
        )}

        {step === "captions" && (
          <div role="radiogroup" aria-label="Caption style" className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {[...CAPTION_STYLES, { id: CUSTOM, name: "Custom", note: "None of these — describe your own" }].map((o) => (
              <OptionCard key={o.id} selected={d.captions === o.id} onSelect={() => setD({ ...d, captions: o.id })} name={o.name} note={o.note}>
                {o.id === CUSTOM ? (
                  <div className="grid aspect-[9/16] w-full place-items-center bg-[radial-gradient(circle_at_50%_35%,rgba(227,23,55,0.35),transparent_60%),#0b0b0d] p-3 text-center text-white">
                    <span>
                      <span className="block text-[28px] leading-none">✍️</span>
                      <span className="mt-3 block text-[13px] font-semibold leading-tight">Your own style</span>
                      <span className="mt-1 block text-[11px] text-white/60">Describe it below</span>
                    </span>
                  </div>
                ) : (
                  <CaptionPreview styleId={o.id} />
                )}
              </OptionCard>
            ))}
          </div>
        )}

        {step === "captions" && d.captions === CUSTOM && (
          <CustomNote
            label="Describe the captions you want"
            value={notes.captions}
            onChange={(v) => setD({ ...d, notes: { ...notes, captions: v } })}
          />
        )}

        {step === "motion" && (
          <div role="radiogroup" aria-label="Motion graphics type" className="mt-7 grid gap-4 md:grid-cols-2">
            {[...MOTION_TYPES, { id: CUSTOM, name: "Custom", note: "None of these — describe your own" }].map((o) => (
              <OptionCard key={o.id} selected={d.motion === o.id} onSelect={() => setD({ ...d, motion: o.id })} name={o.name} note={o.note} large>
                <MotionPreview typeId={o.id} />
              </OptionCard>
            ))}
          </div>
        )}

        {step === "motion" && d.motion === CUSTOM && (
          <CustomNote
            label="Describe the motion graphics you want"
            value={notes.motion}
            onChange={(v) => setD({ ...d, notes: { ...notes, motion: v } })}
          />
        )}

        {step === "sfx" && (
          <div className="mt-7">
            <div role="radiogroup" aria-label="Sound effects" className="grid gap-4 md:grid-cols-2">
              {(
                [
                  { v: true, icon: Volume2, t: "Yes, add sound effects", s: "Whooshes, hits, pops and risers that make every cut and graphic land" },
                  { v: false, icon: VolumeX, t: "No sound effects", s: "Keep it to your voice and music only" },
                ] as const
              ).map((o) => (
                <button
                  key={String(o.v)}
                  type="button"
                  role="radio"
                  aria-checked={d.sfx === o.v}
                  onClick={() => setD({ ...d, sfx: o.v })}
                  className={`flex items-start gap-4 rounded-[22px] p-5 text-left transition-all duration-300 ${d.sfx === o.v ? "bg-ink text-white shadow-[0_18px_40px_-18px_rgba(227,23,55,0.6)]" : "bg-paper text-ink hairline hover:bg-white"}`}
                >
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${d.sfx === o.v ? "bg-crimson" : "bg-white hairline"}`}>
                    <o.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">{o.t}</span>
                    <span className={`mt-0.5 block text-[13px] ${d.sfx === o.v ? "text-white/70" : "text-stone"}`}>{o.s}</span>
                  </span>
                  <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full ${d.sfx === o.v ? "bg-crimson" : "bg-white hairline"}`}>{d.sfx === o.v && <Check className="h-3 w-3" />}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={playSfxDemo} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-medium hairline hover:bg-paper">
              <PlayCircle className="h-4 w-4 text-crimson" /> Hear an example
            </button>
          </div>
        )}

        {step === "brand" && (
          <div className="mt-7">
            <StyleImages projectId={projectId} kind="brand" initial={images} onChange={onBrand} label="Add your logo and brand images" hint="PNG, SVG, JPG, WebP or HEIC · up to 12 images · transparent logos welcome" />
            <p className="mt-3 text-[12.5px] text-stone">{brandCount ? `${brandCount} image${brandCount === 1 ? "" : "s"} added.` : "Optional — you can skip this step and add brand images later."}</p>
          </div>
        )}

        {step === "animations" && (
          <div role="radiogroup" aria-label="Animations" className="mt-7 grid gap-4 md:grid-cols-2">
            <OptionCard
              selected={d.animations === true}
              onSelect={() => setD({ ...d, animations: true })}
              name="Yes, I want animations"
              note={hasAnimations ? "Blender 3D elements animated into your videos — included in your package" : "Blender 3D elements in your videos — not in your package, POWER will send you a quote"}
              large
            >
              <div className="relative">
                <video poster="/media/real/chess-still.jpg" muted loop autoPlay playsInline preload="metadata" aria-hidden="true" className="aspect-video w-full bg-char object-cover">
                  <source src={mediaUrl("/media/real/chess-3d.mp4")} type="video/mp4" />
                  <source src={mediaUrl("/media/real/chess-3d.webm")} type="video/webm" />
                </video>
                <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white backdrop-blur">Example · Puppeteer, Blender 3D</span>
              </div>
            </OptionCard>
            <OptionCard selected={d.animations === false} onSelect={() => setD({ ...d, animations: false })} name="No animations" note="Keep it a clean edit without 3D animation" large>
              <AnimationPreview choice="no" />
            </OptionCard>
          </div>
        )}

        {step === "references" && (
          <div className="mt-7">
            <div role="radiogroup" aria-label="Reference type" className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { id: "images", icon: ImageIcon, t: "Upload images", s: "Screenshots, mood boards, frames you like" },
                  { id: "links", icon: PlayCircle, t: "Send YouTube links", s: "Videos whose editing style you love" },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={d.refMode === o.id}
                  onClick={() => setD({ ...d, refMode: o.id })}
                  className={`flex items-start gap-3 rounded-2xl p-4 text-left transition-all duration-300 ${d.refMode === o.id ? "bg-ink text-white" : "bg-paper text-ink hairline hover:bg-white"}`}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${d.refMode === o.id ? "bg-crimson" : "bg-white hairline"}`}>
                    <o.icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[14.5px] font-semibold">{o.t}</span>
                    <span className={`block text-[13px] ${d.refMode === o.id ? "text-white/70" : "text-stone"}`}>{o.s}</span>
                  </span>
                </button>
              ))}
            </div>
            {d.refMode === "images" && (
              <div className="mt-5">
                <StyleImages projectId={projectId} kind="reference" initial={images} onChange={onRef} label="Add reference images" hint="Screenshots, mood boards, frames you like · JPG, PNG, WebP, GIF or HEIC" />
                {refCount + refImageCount === 0 && <p className="mt-2 text-[12px] text-stone">Upload at least one image to continue.</p>}
              </div>
            )}
            {d.refMode === "links" && (
              <div className="mt-5">
                <label htmlFor="ref-links" className="text-[13px] font-medium">
                  YouTube links <span className="text-stone">(one per line)</span>
                </label>
                <textarea
                  id="ref-links"
                  rows={5}
                  value={d.links}
                  onChange={(e) => setD({ ...d, links: e.target.value })}
                  placeholder={"https://www.youtube.com/watch?v=…\nhttps://youtu.be/…"}
                  className="mt-2 w-full rounded-2xl border border-line bg-paper p-4 font-mono text-[12.5px] outline-none focus:border-ink/30"
                />
                {badLink && (
                  <p role="alert" className="mt-1 text-[12.5px] text-crimson">
                    Not a YouTube link: {badLink}
                  </p>
                )}
              </div>
            )}
            <div className="mt-6">
              <CustomNote
                label="Anything else we should know?"
                hint="Optional — describe the vibe, pacing, colours, things to avoid… in your own words."
                value={notes.extra}
                onChange={(v) => setD({ ...d, notes: { ...notes, extra: v } })}
                optional
              />
            </div>
            <div className="mt-6 rounded-2xl bg-paper p-4 text-[13px] text-char">
              <p className="font-medium">Your picks</p>
              <p className="mt-1 text-stone">
                Editing level: {optionName(EDIT_LEVELS, d.editing)} · Captions: {optionName(CAPTION_STYLES, d.captions)} · Motion graphics: {optionName(MOTION_TYPES, d.motion)} · Sound effects: {d.sfx === null ? "—" : d.sfx ? "Yes" : "No"} · Brand visuals: {brandCount ? `${brandCount} image${brandCount === 1 ? "" : "s"}` : "none yet"}
                {` · Animations: ${d.animations === null ? "—" : d.animations ? "Yes" : "No"}`}
              </p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
          {error}
        </p>
      )}

      <div className="sticky bottom-3 z-10 mt-8 flex items-center justify-between gap-3 rounded-full bg-white/90 p-1.5 backdrop-blur hairline">
        <button type="button" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium disabled:opacity-30">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button
          type="button"
          onClick={next}
          disabled={!canNext || busy}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-medium text-white transition hover:bg-char disabled:opacity-35"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : i === steps.length - 1 ? (
            <>
              Finish style test <Check className="h-4 w-4" />
            </>
          ) : (
            <>
              Continue <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
      <style>{`@keyframes stepIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}

function OptionCard({ selected, onSelect, name, note, children, large }: { selected: boolean; onSelect: () => void; name: string; note: string; children: React.ReactNode; large?: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`group relative rounded-[22px] p-2 text-left transition-all duration-300 ${selected ? "bg-ink text-white shadow-[0_18px_40px_-18px_rgba(227,23,55,0.6)]" : "bg-paper hairline hover:-translate-y-0.5 hover:bg-white"}`}
    >
      <div className={`overflow-hidden rounded-[18px] ring-2 transition ${selected ? "ring-crimson" : "ring-transparent"}`}>{children}</div>
      <div className={`flex items-start justify-between gap-2 px-1.5 pb-1 ${large ? "pt-3" : "pt-2.5"}`}>
        <span className="min-w-0">
          <span className={`block font-semibold tracking-[-0.01em] ${large ? "text-[15px]" : "text-[13px]"}`}>{name}</span>
          <span className={`block leading-snug ${large ? "text-[12.5px]" : "text-[11.5px]"} ${selected ? "text-white/65" : "text-stone"}`}>{note}</span>
        </span>
        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full transition ${selected ? "bg-crimson" : "bg-white hairline"}`}>{selected && <Check className="h-3 w-3" />}</span>
      </div>
    </button>
  );
}

/** Free-text box: what the client wants when no preset fits (or anything else). */
function CustomNote({ label, hint, value, onChange, optional }: { label: string; hint?: string; value: string; onChange: (v: string) => void; optional?: boolean }) {
  const short = !optional && value.trim().length < 10;
  return (
    <div className="mt-5 rounded-2xl bg-paper p-4 hairline sm:p-5">
      <label className="block text-[14px] font-semibold">
        {label}
        {optional && <span className="font-normal text-stone"> (optional)</span>}
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          maxLength={1500}
          placeholder={optional ? "e.g. Fast cuts, warm colours, no emojis in captions…" : "e.g. Big white captions with a yellow highlight on key words, like my favourite channel…"}
          className="mt-2 w-full rounded-xl border border-line bg-white p-3 text-[14px] font-normal outline-none focus:border-ink"
        />
      </label>
      <p className={`mt-1.5 text-[12px] ${short ? "text-crimson" : "text-stone"}`}>
        {hint ?? (short ? "Describe what you want in a sentence or two to continue." : "Great — the team will follow this exactly.")}
      </p>
    </div>
  );
}
