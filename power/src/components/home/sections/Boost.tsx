"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, Check, FileVideo, Loader2, RotateCcw, UploadCloud, Zap } from "lucide-react";
import { STAGE_LABEL, type ProductionStage } from "@/lib/catalog";
import { SplitReveal } from "@/components/ui/Reveal";

interface Step {
  title: string;
  detail: string;
  stage: ProductionStage;
  ms: [number, number];
}

const STEPS: Step[] = [
  { title: "Detect upload", detail: "New file detected in the client workspace.", stage: "upload_received", ms: [700, 900] },
  { title: "Associate client & project", detail: "Matched to client workspace and active project.", stage: "queued", ms: [900, 1200] },
  { title: "Read brief & package", detail: "Loaded project brief and selected package scope.", stage: "analyzing", ms: [1100, 1500] },
  { title: "Organize files & references", detail: "Footage and references filed into the project structure.", stage: "analyzing", ms: [1000, 1400] },
  { title: "Trigger production pipeline", detail: "Configured editing pipeline started for this project.", stage: "in_production", ms: [1200, 1600] },
  { title: "Track editing & rendering", detail: "Editing and render progress tracked.", stage: "in_production", ms: [2200, 2800] },
  { title: "Prepare output for review", detail: "Render packaged for POWER's quality review.", stage: "quality_review", ms: [1000, 1300] },
  { title: "Flag potential errors", detail: "Automated checks run on the output.", stage: "quality_review", ms: [1200, 1500] },
  { title: "Notify the team", detail: "Reviewer notified that output is ready.", stage: "approved", ms: [900, 1100] },
  { title: "Deliver approved files", detail: "Approved files released to the client dashboard.", stage: "delivered", ms: [900, 1100] },
];

const CHIP_ORDER: ProductionStage[] = ["upload_received", "queued", "analyzing", "in_production", "quality_review", "revision_requested", "approved", "delivered"];

interface LogEntry {
  t: number;
  msg: string;
  tone: "info" | "warn" | "ok" | "rev";
}

const sleep = (a: number, b: number) => new Promise((r) => setTimeout(r, a + Math.random() * (b - a)));

export function Boost() {
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [step, setStep] = useState(-1);
  const [stage, setStage] = useState<ProductionStage | null>(null);
  const [visited, setVisited] = useState<Set<ProductionStage>>(new Set());
  const [log, setLog] = useState<LogEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [revision, setRevision] = useState(true);
  const [render, setRender] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const runId = useRef(0);
  const t0 = useRef(0);
  const logRef = useRef<HTMLOListElement>(null);

  useEffect(() => () => void runId.current++, []);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [log]);

  const push = (msg: string, tone: LogEntry["tone"] = "info") => setLog((l) => [...l, { t: (performance.now() - t0.current) / 1000, msg, tone }]);
  const go = (s: ProductionStage) => {
    setStage(s);
    setVisited((v) => new Set(v).add(s));
  };

  const run = useCallback(
    async (f: { name: string; size: number }) => {
      const id = ++runId.current;
      const alive = () => runId.current === id;
      setFile(f);
      setLog([]);
      setVisited(new Set());
      setRender(0);
      setRunning(true);
      t0.current = performance.now();
      for (let i = 0; i < STEPS.length; i++) {
        if (!alive()) return;
        const s = STEPS[i];
        setStep(i);
        go(s.stage);
        if (i === 5) {
          // render progress
          for (let p = 0; p <= 100; p += 4) {
            if (!alive()) return;
            setRender(p);
            await sleep(70, 120);
          }
        } else {
          await sleep(...s.ms);
        }
        if (!alive()) return;
        push(s.detail, s.stage === "delivered" ? "ok" : "info");
        if (i === 7) {
          push("Flag: audio peak above target at 03:12 — routed to editor before review.", "warn");
          if (revision) {
            await sleep(900, 1100);
            if (!alive()) return;
            go("revision_requested");
            push("Reviewer requested a revision: tighten pacing in the intro.", "rev");
            await sleep(1200, 1500);
            if (!alive()) return;
            go("in_production");
            push("Revision in production.");
            await sleep(1500, 1800);
            if (!alive()) return;
            go("quality_review");
            push("Revised output back in quality review.");
            await sleep(1000, 1200);
          }
        }
        if (i === 8) {
          setToast("Team notified — output approved and ready to release.");
          setTimeout(() => alive() && setToast(null), 3200);
        }
      }
      setRunning(false);
    },
    [revision],
  );

  const reset = () => {
    runId.current++;
    setRunning(false);
    setStep(-1);
    setStage(null);
    setVisited(new Set());
    setLog([]);
    setFile(null);
    setRender(0);
  };

  const fmtSize = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

  return (
    <section id="boost" aria-labelledby="boost-title" className="scroll-mt-24 bg-white px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-12 grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <p className="eyebrow mb-5 flex items-center gap-2">
              POWER <span className="text-crimson">→</span> BOOST · 06
            </p>
            <SplitReveal as="h2" text="Meet BOOST, the engine behind production." className="display text-[clamp(2.4rem,6vw,5.2rem)]" bold={["BOOST,"]} />
          </div>
          <div className="space-y-4 md:justify-self-end">
            <p className="max-w-md text-[15px] leading-relaxed text-stone">
              BOOST is POWER&apos;s internal AI-powered production coordinator. When footage lands in your workspace, BOOST routes it through the pipeline and keeps every status visible.
            </p>
            <p className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-stone hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-crimson" /> Simulation — integrations are configured per project
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[32px] bg-char text-white card-shadow">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 md:px-8">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-crimson">
                <Zap size={16} />
              </span>
              <div>
                <p className="text-[14px] font-semibold tracking-tight">BOOST Operations</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">Simulated pipeline · no files leave your device</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-full bg-white/5 px-3 py-2 text-[12px] text-white/80">
                <input type="checkbox" checked={revision} onChange={(e) => setRevision(e.target.checked)} disabled={running} className="accent-[#e31737]" />
                Include a revision request
              </label>
              {step >= 0 && (
                <button onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-[12px] hover:bg-white/15">
                  <RotateCcw size={13} /> Reset
                </button>
              )}
            </div>
          </div>

          {/* status chips */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-white/10 px-5 py-4 md:px-8" aria-label="Production status">
            {CHIP_ORDER.map((c) => {
              const current = stage === c;
              const seen = visited.has(c);
              return (
                <span
                  key={c}
                  className={`shrink-0 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-all duration-500 ${current ? (c === "revision_requested" ? "bg-[#f5a524] text-ink" : "bg-crimson text-white shadow-[0_0_24px_rgba(227,23,55,0.6)]") : seen ? "bg-white/15 text-white" : "bg-white/5 text-white/35"}`}
                >
                  {STAGE_LABEL[c]}
                </span>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">
            {stage ? `Status: ${STAGE_LABEL[stage]}` : ""}
          </p>

          <div className="grid lg:grid-cols-[1fr_1.15fr_0.95fr]">
            {/* intake */}
            <div className="border-b border-white/10 p-5 md:p-8 lg:border-b-0 lg:border-r">
              <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Client workspace · intake</p>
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
                  if (f && !running) void run({ name: f.name, size: f.size });
                }}
                className={`grid min-h-[180px] place-items-center rounded-2xl border border-dashed p-6 text-center transition-colors ${drag ? "border-crimson bg-crimson/10" : "border-white/20 bg-white/[0.03]"}`}
              >
                {file ? (
                  <div className="w-full text-left">
                    <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
                      <FileVideo size={20} className="shrink-0 text-crimson-soft" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">{file.name}</p>
                        <p className="font-mono text-[10px] text-white/45">{fmtSize(file.size)} · read locally, not uploaded</p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
                        <span>Render</span>
                        <span>{render}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-crimson transition-[width] duration-150" style={{ width: `${render}%` }} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <UploadCloud size={26} className="mx-auto mb-3 text-white/50" />
                    <p className="text-[13px] text-white/70">Drop any file to simulate an upload</p>
                    <p className="mt-1 text-[11px] text-white/40">Only the name and size are read, locally.</p>
                  </div>
                )}
              </div>
              <button
                onClick={() => run({ name: "Episode_07_A-cam.mov", size: 18_400_000_000 })}
                disabled={running}
                className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-medium text-ink transition hover:bg-paper disabled:opacity-50"
              >
                {running ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                {running ? "Pipeline running…" : step >= 0 ? "Simulate another upload" : "Simulate an upload"}
              </button>
            </div>

            {/* workflow */}
            <ol className="border-b border-white/10 p-5 md:p-8 lg:border-b-0 lg:border-r" aria-label="BOOST workflow steps">
              {STEPS.map((s, i) => {
                const done = i < step || (!running && step === STEPS.length - 1);
                const cur = i === step && running;
                return (
                  <li key={s.title} className="relative flex gap-3 pb-3.5 last:pb-0">
                    {i < STEPS.length - 1 && <span className={`absolute left-[11px] top-6 h-[calc(100%-16px)] w-px ${done ? "bg-crimson/70" : "bg-white/10"}`} />}
                    <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] transition-colors ${done ? "bg-crimson" : cur ? "bg-white text-ink" : "bg-white/10 text-white/40"}`}>
                      {done ? <Check size={12} /> : cur ? <Loader2 size={12} className="animate-spin" /> : i + 1}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className={`text-[13px] font-medium ${done || cur ? "text-white" : "text-white/45"}`}>{s.title}</p>
                      {cur && <p className="text-[11px] text-white/50">{s.detail}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* log */}
            <div className="p-5 md:p-8">
              <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Event log</p>
              <ol ref={logRef} className="no-scrollbar h-[300px] space-y-2 overflow-y-auto font-mono text-[11px] leading-relaxed lg:h-[420px]" aria-live="polite">
                {log.length === 0 && <li className="text-white/35">Waiting for an upload…</li>}
                {log.map((l, i) => (
                  <li key={i} className={`flex gap-2 rounded-lg px-2.5 py-2 ${l.tone === "warn" ? "bg-[#f5a524]/10 text-[#f5c26b]" : l.tone === "rev" ? "bg-white/5 text-[#f5c26b]" : l.tone === "ok" ? "bg-crimson/15 text-white" : "text-white/70"}`}>
                    <span className="shrink-0 text-white/35">{l.t.toFixed(1).padStart(4, "0")}s</span>
                    {l.tone === "warn" && <AlertTriangle size={12} className="mt-0.5 shrink-0" />}
                    <span>{l.msg}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {toast && (
            <div role="status" className="absolute bottom-5 right-5 flex max-w-[calc(100%-40px)] items-center gap-3 rounded-2xl bg-white px-4 py-3 text-ink shadow-2xl">
              <Bell size={16} className="shrink-0 text-crimson" />
              <span className="text-[13px] font-medium">{toast}</span>
            </div>
          )}
        </div>
        <p className="mt-5 max-w-3xl text-[13px] leading-relaxed text-stone">
          This is an interactive simulation of the intended workflow. Timings are illustrative. In client projects, each step runs only once its integration (storage, editing pipeline, notifications) is configured, and every output passes human quality review before delivery.
        </p>
      </div>
    </section>
  );
}
