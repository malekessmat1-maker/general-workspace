"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, FileVideo, Folder, LayoutGrid, MessageSquare, Pause, Play, UploadCloud } from "lucide-react";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { SplitReveal } from "@/components/ui/Reveal";
import { STAGE_LABEL } from "@/lib/catalog";
import { LoopVideo } from "./media/LoopVideo";

type Tab = "overview" | "files" | "feedback";
const DUR = 252; // sample deliverable length in seconds
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function PortalPreview() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <section id="portal" aria-labelledby="portal-title" className="scroll-mt-24 bg-paper px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-12 grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <p className="eyebrow mb-5">Client portal · 07</p>
            <SplitReveal as="h2" text="Your production, in one place." className="display text-[clamp(2.4rem,6vw,5.2rem)]" bold={["one"]} />
          </div>
          <div className="space-y-5 md:justify-self-end">
            <p className="max-w-md text-[15px] leading-relaxed text-stone">Every client gets a private workspace: upload footage, write briefs, follow production, leave timecoded feedback and download finished files.</p>
            <div className="flex flex-wrap gap-3">
              <MagneticButton href="/portal" variant="dark">
                Open client portal <ArrowUpRight size={16} />
              </MagneticButton>
              <MagneticButton href="/login" variant="light">
                Sign in
              </MagneticButton>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-[32px] bg-white card-shadow">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 md:px-7">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-line" />
              <span className="h-2.5 w-2.5 rounded-full bg-line" />
              <span className="h-2.5 w-2.5 rounded-full bg-line" />
              <span className="ml-3 font-mono text-[11px] text-stone">portal · Sample Studio</span>
            </div>
            <span className="rounded-full bg-paper px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-stone">Preview with sample data</span>
          </div>
          <div className="grid md:grid-cols-[220px_1fr]">
            <nav className="flex gap-1 overflow-x-auto border-b border-line p-3 md:flex-col md:border-b-0 md:border-r md:p-4" aria-label="Portal preview sections">
              {(
                [
                  ["overview", "Overview", LayoutGrid],
                  ["files", "Files & uploads", Folder],
                  ["feedback", "Feedback", MessageSquare],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  aria-pressed={tab === id}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${tab === id ? "bg-ink text-white" : "text-ink hover:bg-paper"}`}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </nav>
            <div className="min-h-[460px] p-5 md:p-7">
              {tab === "overview" && <Overview />}
              {tab === "files" && <Files />}
              {tab === "feedback" && <Feedback />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Overview() {
  const steps = ["upload_received", "queued", "analyzing", "in_production", "quality_review", "approved", "delivered"] as const;
  const cur = 4;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        <div className="rounded-2xl bg-paper p-5">
          <p className="eyebrow mb-2">Active project</p>
          <p className="text-[18px] font-medium tracking-tight">Weekly long-form series</p>
          <p className="text-[13px] text-stone">Long-form Growth · 8 videos</p>
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-[12px]">
              <span className="text-stone">Video quota</span>
              <span className="font-medium">5 of 8 used</span>
            </div>
            <div className="flex gap-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className={`h-2 flex-1 rounded-full ${i < 5 ? "bg-ink" : "bg-line"}`} />
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-paper p-5">
          <p className="eyebrow mb-4">Episode 06 · production</p>
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-[13px]">
                <span className={`h-2.5 w-2.5 rounded-full ${i < cur ? "bg-ink" : i === cur ? "animate-[pulse-dot_1.4s_ease-in-out_infinite] bg-crimson" : "bg-line"}`} />
                <span className={i <= cur ? "text-ink" : "text-stone"}>{STAGE_LABEL[s]}</span>
                {i === cur && <span className="ml-auto rounded-full bg-crimson/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-crimson">Current</span>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="space-y-3">
        {[
          { t: "Episode 05", s: "Awaiting your feedback", c: "bg-crimson text-white" },
          { t: "Episode 04", s: "Delivered", c: "bg-ink text-white" },
          { t: "Episode 03", s: "Delivered", c: "bg-ink text-white" },
          { t: "Style test", s: "Done", c: "bg-paper text-ink hairline" },
          { t: "Invoice", s: "Paid", c: "bg-paper text-ink hairline" },
        ].map((r) => (
          <div key={r.t} className="flex items-center justify-between rounded-2xl p-4 hairline">
            <span className="text-[14px] font-medium">{r.t}</span>
            <span className={`rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] ${r.c}`}>{r.s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Files() {
  const [files, setFiles] = useState([
    { n: "Episode_06_A-cam.mov", p: 100, f: "Footage" },
    { n: "Brand_references.pdf", p: 100, f: "References" },
  ]);
  const [drag, setDrag] = useState(false);
  const add = (name: string) => {
    setFiles((f) => [...f, { n: name, p: 0, f: "Footage" }]);
  };
  useEffect(() => {
    if (!files.some((f) => f.p < 100)) return;
    const id = setInterval(() => setFiles((fs) => fs.map((f) => (f.p < 100 ? { ...f, p: Math.min(100, f.p + 3 + Math.random() * 6) } : f))), 120);
    return () => clearInterval(id);
  }, [files]);
  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) add(f.name);
        }}
        className={`grid place-items-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${drag ? "border-crimson bg-crimson/5" : "border-line"}`}
      >
        <UploadCloud size={26} className="mb-2 text-stone" />
        <p className="text-[14px] font-medium">Drag footage here</p>
        <p className="mb-4 text-[12px] text-stone">Preview only — nothing is uploaded from this page</p>
        <button onClick={() => add(`Episode_0${files.length + 4}_B-cam.mov`)} className="rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white">
          Simulate upload
        </button>
      </div>
      <ul className="mt-4 space-y-2">
        {files.map((f, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl p-3 hairline">
            <FileVideo size={18} className="shrink-0 text-stone" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2 text-[13px]">
                <span className="truncate font-medium">{f.n}</span>
                <span className="shrink-0 text-stone">{f.p >= 100 ? f.f : `${Math.floor(f.p)}%`}</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-mist">
                <div className={`h-full rounded-full ${f.p >= 100 ? "bg-ink" : "bg-crimson"}`} style={{ width: `${f.p}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Feedback() {
  const [time, setTime] = useState(48);
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState([{ t: 12, body: "Can we start on the second sentence? Stronger hook." }]);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setTime((t) => (t + 1) % DUR), 250);
    return () => clearInterval(id);
  }, [playing]);
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-char">
          <LoopVideo src="/media/edit-studio.mp4" poster="/media/edit-studio.jpg" active={playing} style={{ filter: "contrast(1.06) saturate(1.08)" }} />
          <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white backdrop-blur">Episode 05 · preview</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause preview" : "Play preview"} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white">
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <div
            ref={bar}
            role="slider"
            tabIndex={0}
            aria-label="Preview position"
            aria-valuemin={0}
            aria-valuemax={DUR}
            aria-valuenow={time}
            aria-valuetext={fmt(time)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") setTime((t) => Math.min(DUR, t + 5));
              if (e.key === "ArrowLeft") setTime((t) => Math.max(0, t - 5));
            }}
            onPointerDown={(e) => {
              const r = bar.current!.getBoundingClientRect();
              setTime(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * DUR));
            }}
            className="relative h-8 flex-1 cursor-pointer"
          >
            <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
            <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink" style={{ width: `${(time / DUR) * 100}%` }} />
            {notes.map((n, i) => (
              <span key={i} className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-crimson" style={{ left: `${(n.t / DUR) * 100}%` }} />
            ))}
          </div>
          <span className="w-16 shrink-0 text-right font-mono text-[11px] text-stone">
            {fmt(time)} / {fmt(DUR)}
          </span>
        </div>
      </div>
      <div className="flex flex-col">
        <p className="eyebrow mb-3">Timecoded feedback</p>
        <ul className="mb-3 flex-1 space-y-2">
          {notes.map((n, i) => (
            <li key={i} className="rounded-xl bg-paper p-3 text-[13px]">
              <button onClick={() => setTime(n.t)} className="mr-2 rounded-md bg-crimson px-1.5 py-0.5 font-mono text-[10px] text-white">
                {fmt(n.t)}
              </button>
              {n.body}
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            setNotes((n) => [...n, { t: time, body: draft.trim() }].sort((a, b) => a.t - b.t));
            setDraft("");
          }}
          className="flex gap-2"
        >
          <label htmlFor="pp-note" className="sr-only">
            Add a note at {fmt(time)}
          </label>
          <input id="pp-note" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Note at ${fmt(time)}…`} className="h-11 min-w-0 flex-1 rounded-full bg-paper px-4 text-[13px] outline-none focus:ring-2 focus:ring-crimson" />
          <button className="h-11 shrink-0 rounded-full bg-ink px-4 text-[13px] font-medium text-white">Add</button>
        </form>
        <p className="mt-2 text-[11px] text-stone">Preview only — notes here are not saved.</p>
      </div>
    </div>
  );
}
