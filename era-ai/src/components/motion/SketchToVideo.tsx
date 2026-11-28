"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eraser, ImageUp, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { MotionError, motionApi, uploadStill } from "./api";
import { EngineNotice, SoonBadge } from "./EngineNotice";

type Source = "draw" | "upload";
type Stroke = { x: number; y: number }[];
const W = 1080;
const H = 1080;

/** A square drawing pad: pointer, pen or finger. Strokes are kept so they can be undone. */
function DrawPad({ strokes, setStrokes, ink, paper }: { strokes: Stroke[]; setStrokes: (s: Stroke[]) => void; ink: string; paper: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Stroke | null>(null);

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.fillStyle = paper;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = ink;
    c.lineWidth = 9;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const s of strokes) {
      c.beginPath();
      s.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      if (s.length === 1) c.lineTo(s[0].x + 0.1, s[0].y);
      c.stroke();
    }
  }, [strokes, ink, paper]);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  return (
    <canvas
      ref={canvas}
      width={W}
      height={H}
      aria-label="Drawing pad: draw with your mouse, pen or finger"
      role="img"
      className="aspect-square w-full touch-none rounded-[var(--radius-md)] border border-line-strong"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        live.current = [at(e)];
        setStrokes([...strokes, live.current]);
      }}
      onPointerMove={(e) => {
        if (!live.current) return;
        live.current.push(at(e));
        setStrokes([...strokes.slice(0, -1), [...live.current]]);
      }}
      onPointerUp={() => (live.current = null)}
      onPointerCancel={() => (live.current = null)}
    />
  );
}

function padToBlob(strokes: Stroke[], ink: string, paper: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  g.lineWidth = 9;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    g.beginPath();
    s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
  }
  return new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("The drawing couldn't be saved."))), "image/png"));
}

/** /motion/sketch: upload or draw a sketch, then the engine draws it on, line by line. */
export function SketchToVideo({ healthy, footageSoon, footageReady = false }: { healthy: boolean; footageSoon: boolean; footageReady?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source>("draw");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [ink, setInk] = useState("#16181D");
  const [paper, setPaper] = useState("#FAF8F2");
  const [seconds, setSeconds] = useState(6);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<MotionError | null>(null);
  const down = !healthy || error?.unavailable;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const ready = source === "draw" ? strokes.length > 0 : Boolean(file);
  async function make() {
    if (!ready || step) return;
    setError(null);
    try {
      setStep("Sending your sketch…");
      const blob = source === "draw" ? await padToBlob(strokes, ink, paper) : file!;
      const assetId = await uploadStill(blob, true);
      setStep("Drawing it on…");
      const r = await motionApi<{ id: string }>("/animate/sketch", { json: { assetId, seconds, ink, paper } });
      router.push(`/motion/edit/${r.id}`);
    } catch (e) {
      setError(e instanceof MotionError ? e : new MotionError(0, null, "Something went wrong."));
      setStep(null);
    }
  }

  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-10 text-ink sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/motion" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> Motion
        </Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Sketch to video</h1>
        <p className="mt-3 max-w-2xl text-muted">Draw here, or upload a photo of a drawing on plain paper. Era cleans up the lines and draws them on, stroke by stroke.</p>

        {down ? (
          <div className="mt-8">
            <EngineNotice action={<Button variant="outline" onClick={() => setError(null)}>Try again</Button>} />
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
            <div className="grid content-start gap-3">
              <ChoiceGroup legend="Sketch" legendHidden value={source} onChange={setSource} options={[{ id: "draw", label: "Draw it" }, { id: "upload", label: "Upload a photo" }]} />
              {source === "draw" ? (
                <>
                  <DrawPad strokes={strokes} setStrokes={setStrokes} ink={ink} paper={paper} />
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setStrokes(strokes.slice(0, -1))} disabled={!strokes.length}><Undo2 className="size-4" aria-hidden /> Undo line</Button>
                    <Button variant="ghost" onClick={() => setStrokes([])} disabled={!strokes.length}><Eraser className="size-4" aria-hidden /> Clear</Button>
                  </div>
                </>
              ) : url ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */}
                  <img src={url} alt="Your sketch" className="aspect-square w-full rounded-[var(--radius-md)] border border-line object-contain" style={{ background: paper }} />
                  <button type="button" className="justify-self-start text-sm text-muted underline underline-offset-4 hover:text-ink" onClick={() => input.current?.click()}>Use another photo</button>
                </>
              ) : (
                <button type="button" onClick={() => input.current?.click()} className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-surface p-6 text-center hover:border-accent">
                  <ImageUp className="size-6 text-accent-ink" aria-hidden />
                  <span className="font-medium">Choose a photo of your sketch</span>
                  <span className="text-sm text-muted">Dark lines on light paper work best.</span>
                </button>
              )}
              <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setFile(f); setUrl(URL.createObjectURL(f)); } }} />
            </div>

            <div className="grid content-start gap-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <label className="grid gap-2 text-sm">
                  <span className="t-label text-muted">Ink</span>
                  <input type="color" value={ink} onChange={(e) => setInk(e.target.value.toUpperCase())} className="h-11 w-full cursor-pointer rounded-[var(--radius-sm)] border border-line bg-surface" />
                </label>
                <label className="grid gap-2 text-sm">
                  <span className="t-label text-muted">Paper</span>
                  <input type="color" value={paper} onChange={(e) => setPaper(e.target.value.toUpperCase())} className="h-11 w-full cursor-pointer rounded-[var(--radius-sm)] border border-line bg-surface" />
                </label>
              </div>
              <div>
                <label htmlFor="sketch-seconds" className="t-label mb-3 block text-muted">Length: {seconds} s</label>
                <input id="sketch-seconds" type="range" min={2} max={20} step={1} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </div>
              <fieldset>
                <legend className="t-label mb-3 text-muted">Result</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-[var(--radius-md)] border border-accent bg-raised p-3">
                    <p className="text-sm font-medium">Drawn on</p>
                    <p className="mt-1 text-xs text-muted">Your lines, cleaned up and drawn on with a pen.</p>
                  </div>
                  {footageSoon && footageReady && (
                    <Link href="/motion/ai?tool=sketch_footage" className="rounded-[var(--radius-md)] border border-line bg-surface p-3 hover:border-line-strong">
                      <p className="text-sm font-medium">Realistic footage</p>
                      <p className="mt-1 text-xs text-muted">Your sketch as AI video that looks filmed. Opens AI video.</p>
                    </Link>
                  )}
                  {footageSoon && !footageReady && (
                    <div aria-disabled className="rounded-[var(--radius-md)] border border-dashed border-line bg-surface p-3 opacity-80">
                      <p className="flex items-center justify-between gap-2 text-sm font-medium text-ink-2">Realistic footage <SoonBadge /></p>
                      <p className="mt-1 text-xs text-muted">Your sketch as AI video that looks filmed.</p>
                    </div>
                  )}
                </div>
              </fieldset>
              {error && !error.unavailable && <p role="alert" className="field-error">{error.message}</p>}
              <div className="flex flex-wrap items-center gap-4">
                <Button size="lg" onClick={() => void make()} disabled={!ready || Boolean(step)} aria-busy={Boolean(step) || undefined}>
                  {step && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {step ?? "Animate the sketch"}
                </Button>
                <span className="text-sm text-muted">It opens on a timeline, where you can add an effect.</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
