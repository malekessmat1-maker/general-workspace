"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ImageUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { MotionError, motionApi, uploadStill } from "./api";
import { CameraPreview } from "./CameraPreview";
import { EngineNotice } from "./EngineNotice";
import { PresetPicker } from "./PresetPicker";
import { useCatalogue } from "./useCatalogue";

const ASPECTS = [
  { id: "9:16", label: "9:16" },
  { id: "16:9", label: "16:9" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
] as const;
type AspectId = (typeof ASPECTS)[number]["id"];

/** /motion/photo: a still, a camera move from the engine's live list, a preview, then the shot on a timeline. */
export function AnimatePhoto({ healthy }: { healthy: boolean }) {
  const router = useRouter();
  const { data, error: catError, retry } = useCatalogue();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [picked, setPreset] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(5);
  const [aspect, setAspect] = useState<AspectId>("9:16");
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<MotionError | null>(null);
  const presets = data?.camera ?? null;
  const preset = picked ?? presets?.[0]?.id ?? null;
  const down = !healthy || catError?.unavailable || error?.unavailable;

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) {
      setError(new MotionError(415, "type", "Choose a PNG, JPEG or WebP picture."));
      return;
    }
    setFile(f);
    setUrl(URL.createObjectURL(f));
  }

  async function make() {
    if (!file || !preset || step) return;
    setError(null);
    try {
      setStep("Sending your picture…");
      const assetId = await uploadStill(file);
      setStep("Making the move…");
      const r = await motionApi<{ id: string }>("/animate/image", { json: { assetId, preset, seconds, aspect } });
      router.push(`/motion/edit/${r.id}`);
    } catch (e) {
      setError(e instanceof MotionError ? e : new MotionError(0, null, "Something went wrong."));
      setStep(null);
    }
  }

  const chosen = presets?.find((p) => p.id === preset);
  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-10 text-ink sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/motion" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> Motion
        </Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Animate a photo</h1>
        <p className="mt-3 max-w-2xl text-muted">Upload a still and pick a camera move. The preview here is a rough idea; the finished shot opens in the motion editor.</p>

        {down ? (
          <div className="mt-8">
            <EngineNotice action={<Button variant="outline" onClick={() => { setError(null); retry(); }}>Try again</Button>} />
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <div className="grid content-start gap-4">
              {url && preset ? (
                <CameraPreview src={url} preset={preset} seconds={seconds} aspect={aspect} alt="Preview of your picture with the camera move" className="mx-auto w-full max-w-[22rem]" />
              ) : (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
                  className="flex aspect-[9/16] w-full max-w-[22rem] flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-surface p-6 text-center transition-colors hover:border-accent"
                >
                  <ImageUp className="size-6 text-accent-ink" aria-hidden />
                  <span className="font-medium">Choose a photo</span>
                  <span className="text-sm text-muted">PNG, JPEG or WebP. Drop it here or click.</span>
                </button>
              )}
              {url && (
                <button type="button" className="justify-self-start text-sm text-muted underline underline-offset-4 hover:text-ink" onClick={() => input.current?.click()}>
                  Use another photo
                </button>
              )}
              <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            </div>

            <div className="grid content-start gap-6">
              <div>
                <p className="t-label mb-3 text-muted">Camera move</p>
                {presets ? (
                  <PresetPicker
                    label="Camera move"
                    presets={presets.map((p) => ({ ...p, badge: p.layered ? "Depth" : null }))}
                    value={preset}
                    onChange={(id) => {
                      setPreset(id);
                      const p = presets.find((x) => x.id === id);
                      if (p) setSeconds(p.seconds);
                    }}
                  />
                ) : (
                  <p role="status" aria-busy="true" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading camera moves…</p>
                )}
                {chosen?.layered && <p className="field-hint mt-2">Depth moves lift the subject off the background. If there&rsquo;s no clear subject, the flat version of the move is used.</p>}
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="photo-seconds" className="t-label mb-3 block text-muted">Length: {seconds.toFixed(1)} s</label>
                  <input id="photo-seconds" type="range" min={1} max={15} step={0.5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </div>
                <ChoiceGroup legend="Shape" value={aspect} onChange={setAspect} options={ASPECTS} />
              </div>
              {error && !error.unavailable && <p role="alert" className="field-error">{error.message}</p>}
              <div className="flex flex-wrap items-center gap-4">
                <Button size="lg" onClick={() => void make()} disabled={!file || !preset || Boolean(step)} aria-busy={Boolean(step) || undefined}>
                  {step && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {step ?? "Make the shot"}
                </Button>
                <span className="text-sm text-muted">It opens on a timeline, where you can change the move or add an effect.</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
