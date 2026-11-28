"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { MotionError, motionApi } from "./api";
import { EngineNotice } from "./EngineNotice";
import { useCatalogue } from "./useCatalogue";

const ASPECTS = [
  { id: "9:16", label: "9:16 vertical" },
  { id: "16:9", label: "16:9 wide" },
  { id: "1:1", label: "1:1 square" },
  { id: "4:5", label: "4:5 portrait" },
] as const;
type AspectId = (typeof ASPECTS)[number]["id"];

const AUTO = "auto";

/** /motion/explainer: a prompt, a structure, a style and a language, then the explainer opens in the motion editor. */
export function ExplainerCreate({ healthy }: { healthy: boolean }) {
  const router = useRouter();
  const { data, error: catError, retry } = useCatalogue();
  const [prompt, setPrompt] = useState("");
  const [template, setTemplate] = useState<string>(AUTO);
  const [style, setStyle] = useState<string>(AUTO);
  const [language, setLanguage] = useState<string>("en");
  const [aspect, setAspect] = useState<AspectId>("9:16");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MotionError | null>(null);
  const down = !healthy || catError?.unavailable || error?.unavailable;
  const ex = data?.explainer;

  async function create() {
    if (prompt.trim().length < 3 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await motionApi<{ id: string }>("/explainers", {
        json: { prompt: prompt.trim(), aspect, language, ...(template !== AUTO ? { template } : {}), ...(style !== AUTO ? { style } : {}) },
      });
      router.push(`/motion/edit/${r.id}`);
    } catch (e) {
      setError(e instanceof MotionError ? e : new MotionError(0, null, "Something went wrong."));
      setBusy(false);
    }
  }

  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-10 text-ink sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/motion" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> Motion
        </Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Make an explainer</h1>
        <p className="mt-3 text-muted">Say what the video explains. List the points or steps if you have them; Era never makes up numbers you didn&rsquo;t give.</p>

        {down ? (
          <div className="mt-8">
            <EngineNotice action={<Button variant="outline" onClick={() => { setError(null); retry(); }}>Try again</Button>} />
          </div>
        ) : (
          <form
            className="mt-8 grid gap-8"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <div>
              <label htmlFor="explainer-prompt" className="t-label mb-3 block text-muted">What it explains</label>
              <textarea
                id="explainer-prompt"
                dir="auto"
                rows={4}
                maxLength={4000}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="How our app saves you time: 1. import your clips 2. pick a look 3. post in one tap"
                aria-describedby={error && !error.unavailable ? "explainer-error" : undefined}
                aria-invalid={Boolean(error && !error.unavailable) || undefined}
                className="w-full resize-y rounded-[var(--radius-md)] border border-line-strong bg-surface p-4 text-[0.9375rem] leading-relaxed text-ink placeholder:text-muted focus:border-ink"
              />
            </div>

            {!ex ? (
              <div role="status" aria-busy="true" className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading structures and styles…
              </div>
            ) : (
              <>
                <ChoiceGroup
                  legend="Structure"
                  variant="tile"
                  listClassName="sm:grid-cols-3"
                  value={template}
                  onChange={setTemplate}
                  options={[{ id: AUTO, label: "Let Era pick", hint: "Read from your prompt" }, ...ex.templates.map((t) => ({ id: t.id, label: t.label, hint: t.about }))]}
                />
                <ChoiceGroup
                  legend="Style"
                  variant="tile"
                  listClassName="sm:grid-cols-3"
                  value={style}
                  onChange={setStyle}
                  options={[{ id: AUTO, label: "Let Era pick", hint: "Read from your prompt" }, ...ex.styles.map((t) => ({ id: t.id, label: t.label, hint: t.about }))]}
                />
                <div className="grid gap-8 sm:grid-cols-2">
                  <ChoiceGroup legend="Language" value={language} onChange={setLanguage} options={ex.languages.map((l) => ({ id: l.id, label: <span dir="auto">{l.label}</span> }))} />
                  <ChoiceGroup legend="Shape" value={aspect} onChange={setAspect} options={ASPECTS} />
                </div>
              </>
            )}

            {error && !error.unavailable && (
              <p id="explainer-error" role="alert" className="field-error">{error.message}</p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" size="lg" disabled={prompt.trim().length < 3 || busy || !ex} aria-busy={busy || undefined}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {busy ? "Building your scenes…" : "Make the explainer"}
              </Button>
              <span className="text-sm text-muted">It opens in the motion editor, where you change every scene.</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
