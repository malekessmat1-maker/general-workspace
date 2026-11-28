"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { cn } from "@/lib/cn";
import { AI_GENERATED_LABEL } from "@/lib/premium/ai-video";
import { uploadReferenceImage } from "@/lib/upload-footage";
import { humanError } from "@/lib/ui/human-error";
import { EngineNotice, SoonBadge } from "./EngineNotice";
import { PresetPicker } from "./PresetPicker";

type Tool = "sketch_footage" | "ai_effects" | "ai_characters";
type Tier = { id: "premium" | "ultra"; label: string; hint: string; aspects: string[]; allowed: boolean; upgrade: string | null; durations: { seconds: number; credits: number }[] };
type Availability = {
  tools: Tool[];
  pictures: boolean;
  characters: "ready" | "storage_pending" | "off";
  tiers: Tier[];
  effects: { id: string; label: string; hint: string; maxPromptChars: number }[];
  maxSketchChars: number;
  maxReferences: number;
  consent: Record<"me" | "someone_else", { en: string; ar: string }>;
};
type Shot = { id: string; status: "preparing" | "running" | "succeeded" | "failed"; error: string | null; fileUrl: string | null };
type Character = { id: string; name: string; description: string; kind: "fictional" | "real_person"; pictures: number; consent: { subject: string; subjectName: string; statementSha256: string } | null; createdAt: string };

const TABS: { id: Tool; label: string }[] = [
  { id: "sketch_footage", label: "Sketch to footage" },
  { id: "ai_effects", label: "AI effects" },
  { id: "ai_characters", label: "AI characters" },
];

/** Era's calls; any failure becomes words a customer can read (status kept so the page can tell "coming soon"). */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/premium/ai-video${path}`, { cache: "no-store", ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw Object.assign(new Error(humanError(new Error(data?.error ?? "That didn't work. Please try again."))), { status: res.status });
  return data;
}

/**
 * A sketch photo cleaned in the browser: grey, paper divided out, dark lines kept black on white (no upload until it's
 * clean). Drawings made on Era's own pad are already clean.
 */
async function cleanSketch(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  const paper = sum / (px.length / 4);
  for (let i = 0; i < px.length; i += 4) {
    const y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = y < paper * 0.72 ? 0 : 255;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("That picture couldn't be read. Try a PNG or JPEG.");
  return new File([blob], "sketch.png", { type: "image/png" });
}

/** Quality, length and shape, with the price of the choice (the same as any premium video). */
function ShotOptions({ tiers, value, onChange }: { tiers: Tier[]; value: { tier: Tier["id"]; seconds: number; aspect: string }; onChange: (v: { tier: Tier["id"]; seconds: number; aspect: string }) => void }) {
  const tier = tiers.find((t) => t.id === value.tier) ?? tiers[0];
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      <ChoiceGroup legend="Quality" value={tier.id} onChange={(id) => { const t = tiers.find((x) => x.id === id)!; onChange({ tier: t.id, seconds: t.durations[0].seconds, aspect: t.aspects.includes(value.aspect) ? value.aspect : t.aspects[0] }); }}
        options={tiers.map((t) => ({ id: t.id, label: t.label, hint: t.allowed ? t.hint : t.upgrade ?? t.hint }))} />
      <ChoiceGroup legend="Length" value={String(value.seconds)} onChange={(s) => onChange({ ...value, seconds: Number(s) })} options={tier.durations.map((d) => ({ id: String(d.seconds), label: `${d.seconds} s` }))} />
      <ChoiceGroup legend="Shape" value={value.aspect} onChange={(a) => onChange({ ...value, aspect: a })} options={tier.aspects.map((a) => ({ id: a, label: a }))} />
    </div>
  ); // prettier-ignore
}

function costOf(tiers: Tier[], o: { tier: Tier["id"]; seconds: number }) {
  return tiers.find((t) => t.id === o.tier)?.durations.find((d) => d.seconds === o.seconds)?.credits ?? 0;
}

/** Follows a shot until it's done and shows it, marked AI-generated. */
function ShotResult({ shot, onDone }: { shot: Shot; onDone: (s: Shot) => void }) {
  useEffect(() => {
    if (shot.status === "succeeded" || shot.status === "failed") return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/premium/shots/${shot.id}`, { cache: "no-store" }).catch(() => null);
      const d = r?.ok ? ((await r.json()) as { shot: Shot }) : null;
      onDone(d?.shot ?? { ...shot });
    }, 4_000);
    return () => clearTimeout(t);
  }, [shot, onDone]);
  if (shot.status === "failed") return <p role="alert" className="field-error">{shot.error ?? "This video couldn't be made. Your credits were returned."}</p>;
  if (shot.status !== "succeeded" || !shot.fileUrl) {
    return <p role="status" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Making your video… this takes a few minutes.</p>;
  }
  return (
    <figure className="grid gap-2">
      <div className="relative w-full max-w-sm">
        <video src={shot.fileUrl} controls playsInline className="w-full rounded-[var(--radius-md)] bg-black" />
        <span className="t-label absolute start-2 top-2 rounded-full bg-black/70 px-2 py-1 text-[10px] text-white">{AI_GENERATED_LABEL}</span>
      </div>
      <figcaption className="text-sm text-muted">
        {AI_GENERATED_LABEL} video. <a href={`${shot.fileUrl}?download=1`} className="font-medium text-ink underline underline-offset-4">Download</a>
      </figcaption>
    </figure>
  );
}

function PicturePick({ label, file, onFile, hint }: { label: string; file: File | null; onFile: (f: File) => void; hint: string }) {
  const input = useRef<HTMLInputElement>(null);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <div className="grid gap-2">
      <button type="button" onClick={() => input.current?.click()} className="flex aspect-square w-full max-w-[18rem] items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-surface text-center hover:border-accent">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
          <img src={url} alt={label} className="size-full object-contain" />
        ) : (
          <span className="grid justify-items-center gap-2 p-6"><ImagePlus className="size-6 text-accent-ink" aria-hidden /><span className="font-medium">{label}</span><span className="text-sm text-muted">{hint}</span></span>
        )}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
    </div>
  );
}

/** /motion/ai: sketch → realistic footage, AI effects and AI characters. */
export function AiVideoStudio({ initial }: { initial: Tool | null }) {
  const [a, setA] = useState<Availability | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "soon" | "down">("loading");
  const [tab, setTab] = useState<Tool | null>(initial);
  useEffect(() => {
    api<Availability>("")
      .then((d) => (setA(d), setState("ready"), setTab((t) => (t && d.tools.includes(t) ? t : d.tools[0] ?? null))))
      .catch((e: { status?: number }) => setState(e.status === 404 ? "soon" : "down"));
  }, []);

  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-10 text-ink sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/motion" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> Motion</Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">AI video</h1>
        <p className="mt-3 max-w-2xl text-muted">Turn a sketch into footage that looks filmed, add an AI effect to a picture, or make videos with a character. Every result is marked {AI_GENERATED_LABEL}.</p>
        {state === "loading" && <p role="status" aria-busy="true" className="mt-8 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading…</p>}
        {state === "soon" && <div className="mt-8 flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line bg-surface p-5 text-sm text-ink-2"><SoonBadge /> AI video is coming soon to your account.</div>}
        {state === "down" && <div className="mt-8"><EngineNotice title="AI video is resting for a moment">AI video is unavailable right now. Nothing was charged; please try again later.</EngineNotice></div>}
        {state === "ready" && a && (
          <>
            <div role="tablist" aria-label="AI video tools" className="mt-8 flex flex-wrap gap-2">
              {TABS.filter((t) => a.tools.includes(t.id)).map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("h-11 rounded-full border px-4 text-sm", tab === t.id ? "border-ink bg-ink text-bg" : "border-line-strong text-ink hover:bg-surface")}>{t.label}</button>
              ))}
            </div>
            <div className="mt-8">
              {tab === "sketch_footage" && <PictureTool a={a} mode="sketch" />}
              {tab === "ai_effects" && <PictureTool a={a} mode="effect" />}
              {tab === "ai_characters" && <Characters a={a} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PictureTool({ a, mode }: { a: Availability; mode: "sketch" | "effect" }) {
  const [file, setFile] = useState<File | null>(null);
  const [effect, setEffect] = useState<string>(a.effects[0]?.id ?? "");
  const [prompt, setPrompt] = useState("");
  const [opts, setOpts] = useState({ tier: a.tiers[0].id, seconds: a.tiers[0].durations[0].seconds, aspect: a.tiers[0].aspects[0] });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const max = mode === "sketch" ? a.maxSketchChars : a.effects.find((e) => e.id === effect)?.maxPromptChars ?? 500;
  const cost = costOf(a.tiers, opts);
  const allowed = a.tiers.find((t) => t.id === opts.tier)?.allowed !== false;

  async function make() {
    if (!file || busy) return;
    setError(null);
    setShot(null);
    try {
      setBusy(mode === "sketch" ? "Cleaning up your sketch…" : "Uploading your picture…");
      const pic = mode === "sketch" ? await cleanSketch(file) : file;
      setBusy("Uploading…");
      const imageKey = await uploadReferenceImage(pic);
      setBusy("Starting…");
      const body = { imageKey, prompt, tier: opts.tier, durationS: opts.seconds, aspect: opts.aspect, requestId: crypto.randomUUID(), ...(mode === "effect" ? { effect } : {}) };
      const r = await api<{ shot: Shot }>(mode === "sketch" ? "/sketch" : "/effects", { method: "POST", body: JSON.stringify(body) });
      setShot(r.shot);
    } catch (e) {
      setError(humanError(e));
    } finally {
      setBusy(null);
    }
  }

  if (!a.pictures) return <EngineNotice title="Pictures can't be used yet">This tool starts from a picture, which isn&rsquo;t available right now.</EngineNotice>;
  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <PicturePick label={mode === "sketch" ? "Choose your sketch" : "Choose a picture"} hint={mode === "sketch" ? "Dark lines on light paper. Era cleans it up first." : "A photo, or a frame from a clip."} file={file} onFile={setFile} />
      <div className="grid content-start gap-6">
        {mode === "effect" && (
          <div>
            <p className="t-label mb-3 text-muted">Effect</p>
            <PresetPicker label="Effect" presets={a.effects.map((e) => ({ id: e.id, label: e.label, description: e.hint }))} value={effect} onChange={setEffect} />
          </div>
        )}
        <label className="grid gap-2">
          <span className="t-label text-muted">{mode === "sketch" ? "What it shows (optional)" : "About the scene (optional)"}</span>
          <textarea dir="auto" rows={3} maxLength={max} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={mode === "sketch" ? "A wooden cabin by a lake at sunrise, mist on the water" : "A quiet street in the evening"}
            className="w-full rounded-[var(--radius-md)] border border-line-strong bg-surface p-3 text-[0.9375rem] text-ink placeholder:text-muted focus:border-ink" />
        </label>
        <ShotOptions tiers={a.tiers} value={opts} onChange={setOpts} />
        {error && <p role="alert" className="field-error">{error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={() => void make()} disabled={!file || Boolean(busy) || !allowed} aria-busy={Boolean(busy) || undefined}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {busy ?? (mode === "sketch" ? "Make footage" : "Add the effect")}
          </Button>
          <span className="text-sm text-muted">{cost ? `Costs ${cost.toLocaleString("en-US")} credits. Refunded if it fails.` : "Included for your account."}</span>
        </div>
        {shot && <ShotResult shot={shot} onDone={setShot} />}
      </div>
    </div>
  ); // prettier-ignore
}

function Characters({ a }: { a: Availability }) {
  const [list, setList] = useState<Character[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (a.characters !== "ready") return;
    api<{ characters: Character[] }>("/characters").then((d) => setList(d.characters)).catch((e) => setError(humanError(e)));
  }, [a.characters]);
  if (a.characters !== "ready") {
    return (
      <div className="grid gap-4">
        <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line bg-surface p-5 text-sm text-ink-2"><SoonBadge /> AI characters are coming soon.</div>
        <ConsentPreview a={a} />
      </div>
    );
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <NewCharacter a={a} onCreated={(c) => setList((l) => [c, ...(l ?? [])])} />
      <div className="grid content-start gap-3">
        <h2 className="text-sm font-medium text-muted">Your characters</h2>
        {error && <p role="alert" className="field-error">{error}</p>}
        {list?.length === 0 && <p className="text-sm text-muted">Characters you make appear here.</p>}
        {list?.map((c) => <CharacterCard key={c.id} a={a} c={c} onDeleted={() => setList((l) => (l ?? []).filter((x) => x.id !== c.id))} />)}
      </div>
    </div>
  );
}

/** The consent rules, shown before characters are available so customers know what to expect. */
function ConsentPreview({ a }: { a: Availability }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-raised p-5 text-sm">
      <p className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4 text-accent-ink" aria-hidden /> How characters keep people safe</p>
      <ul className="mt-3 grid list-disc gap-1.5 ps-5 text-muted">
        <li>A real face needs that person&rsquo;s consent: you confirm it&rsquo;s you, or upload their signed release.</li>
        <li>No public figures, and no one under 18.</li>
        <li>Deleting a character withdraws its consent. Every video is marked {AI_GENERATED_LABEL}.</li>
      </ul>
      <p className="mt-3 text-muted">{a.consent.me.en}</p>
      <p className="mt-1 text-muted" dir="rtl" lang="ar">{a.consent.me.ar}</p>
    </div>
  );
}

function NewCharacter({ a, onCreated }: { a: Availability; onCreated: (c: Character) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pictures, setPictures] = useState<File[]>([]);
  const [subject, setSubject] = useState<"me" | "someone_else">("me");
  const [subjectName, setSubjectName] = useState("");
  const [adult, setAdult] = useState(false);
  const [agree, setAgree] = useState(false);
  const [release, setRelease] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ en: string; ar?: string } | null>(null);
  const real = pictures.length > 0;
  const ready = name.trim() && (!real || (subjectName.trim() && adult && agree && (subject === "me" || release)));

  async function create() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const referenceKeys = [];
      for (const p of pictures) referenceKeys.push(await uploadReferenceImage(p));
      const attestationKey = real && subject === "someone_else" && release ? await uploadReferenceImage(release) : null;
      const res = await fetch("/api/premium/ai-video/characters", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, referenceKeys, consent: real ? { subject, subjectName, adult, agree, attestationKey } : null }),
      }); // prettier-ignore
      const d = (await res.json().catch(() => null)) as { character?: Character; error?: string; messageAr?: string } | null;
      if (!res.ok || !d?.character) return setError({ en: humanError(new Error(d?.error ?? "The character couldn't be saved.")), ar: d?.messageAr });
      onCreated(d.character);
      setName(""); setDescription(""); setPictures([]); setAgree(false); setAdult(false); setRelease(null); // prettier-ignore
    } catch (e) {
      setError({ en: humanError(e) });
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-[var(--radius-md)] border border-line-strong bg-surface p-3 text-[0.9375rem] text-ink placeholder:text-muted focus:border-ink";
  return (
    <form className="grid content-start gap-4 rounded-[var(--radius-lg)] border border-line bg-raised p-5" onSubmit={(e) => { e.preventDefault(); void create(); }}>
      <h2 className="font-medium">New character</h2>
      <label className="grid gap-1.5 text-sm"><span className="text-muted">Name</span><input dir="auto" className={input} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Captain Nova" /></label>
      <label className="grid gap-1.5 text-sm"><span className="text-muted">Look (optional)</span><textarea dir="auto" rows={2} className={input} value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} placeholder="A cheerful robot with a round blue body and orange lights" /></label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">Pictures (optional, up to {a.maxReferences})</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => setPictures([...(e.target.files ?? [])].slice(0, a.maxReferences))} className="text-sm text-muted file:me-3 file:h-10 file:rounded-full file:border file:border-line-strong file:bg-surface file:px-4 file:text-ink" />
        <span className="field-hint">Pictures count as a real person&rsquo;s face, so they need consent below.</span>
      </label>
      {real && (
        <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-line p-4">
          <legend className="px-1 text-sm font-medium"><ShieldCheck className="me-1 inline size-4 text-accent-ink" aria-hidden />Consent</legend>
          <ChoiceGroup legend="Who is in the pictures?" value={subject} onChange={setSubject} options={[{ id: "me", label: "This is me" }, { id: "someone_else", label: "Someone else" }]} />
          <label className="grid gap-1.5 text-sm"><span className="text-muted">Their full name, as on the consent</span><input dir="auto" className={input} value={subjectName} maxLength={80} onChange={(e) => setSubjectName(e.target.value)} /></label>
          {subject === "someone_else" && <PicturePick label="Upload their signed release" hint="A photo or scan of the signed form." file={release} onFile={setRelease} />}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1" /> The person is 18 or older.</label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" />
            <span>{a.consent[subject].en}<span className="mt-1 block text-muted" dir="rtl" lang="ar">{a.consent[subject].ar}</span></span>
          </label>
        </fieldset>
      )}
      {error && <p role="alert" className="field-error">{error.en}{error.ar && <span className="block" dir="rtl" lang="ar">{error.ar}</span>}</p>}
      <Button type="submit" disabled={!ready || busy} aria-busy={busy || undefined}>{busy && <Loader2 className="size-4 animate-spin" aria-hidden />}Save character</Button>
    </form>
  );
}

function CharacterCard({ a, c, onDeleted }: { a: Availability; c: Character; onDeleted: () => void }) {
  const [prompt, setPrompt] = useState("");
  const [opts, setOpts] = useState({ tier: a.tiers[0].id, seconds: a.tiers[0].durations[0].seconds, aspect: a.tiers[0].aspects[0] });
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function make() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ shot: Shot }>(`/characters/${c.id}/shots`, { method: "POST", body: JSON.stringify({ prompt, tier: opts.tier, durationS: opts.seconds, aspect: opts.aspect, requestId: crypto.randomUUID() }) });
      setShot(r.shot);
    } catch (e) {
      setError(humanError(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!confirm(`Delete ${c.name}? Its consent is withdrawn and no new video can be made with it.`)) return;
    const r = await fetch(`/api/premium/ai-video/characters/${c.id}`, { method: "DELETE" }).catch(() => null);
    if (r?.ok) onDeleted();
    else setError("The character couldn't be deleted. Please try again.");
  }
  return (
    <article className="grid gap-3 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium" dir="auto">{c.name}</h3>
          <p className="text-xs text-muted">{c.kind === "real_person" ? `Real person · consent recorded (${c.consent?.subject === "me" ? "you" : c.consent?.subjectName})` : "Made-up character"}</p>
        </div>
        <button type="button" onClick={() => void remove()} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs text-ink hover:bg-surface"><Trash2 className="size-3.5" /> Delete</button>
      </header>
      <textarea dir="auto" rows={2} value={prompt} maxLength={1200} onChange={(e) => setPrompt(e.target.value)} placeholder="Walking through a rainy neon street at night" aria-label={`Scene for ${c.name}`} className="w-full rounded-[var(--radius-md)] border border-line-strong bg-surface p-3 text-sm text-ink placeholder:text-muted focus:border-ink" />
      <ShotOptions tiers={a.tiers} value={opts} onChange={setOpts} />
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void make()} disabled={!prompt.trim() || busy}>{busy && <Loader2 className="size-4 animate-spin" aria-hidden />}Make a video</Button>
        <span className="text-xs text-muted">Costs {costOf(a.tiers, opts).toLocaleString("en-US")} credits. Refunded if it fails.</span>
      </div>
      {shot && <ShotResult shot={shot} onDone={setShot} />}
    </article>
  );
}
