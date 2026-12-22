"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Dropzone, useUploads } from "./Uploads";
import { engine, readDraft, type Style, type Summary } from "./engine";

const KINDS = [
  { id: "", label: "Everything" }, { id: "business", label: "Business" }, { id: "personal", label: "Personal" }, { id: "ads", label: "Ads" },
] as const;
const KIND_NAME: Record<string, string> = { "": "For everything", business: "For business videos", personal: "For personal videos", ads: "For ads" };

/** Era DNA: the customer's styles, and starting the test for a new one on their own video. */
export function StyleHome() {
  const router = useRouter();
  const from = useSearchParams().get("from");
  const up = useUploads();
  const [styles, setStyles] = useState<Style[] | null>(null);
  const [edits, setEdits] = useState<Summary[]>([]);
  const [name, setName] = useState("My style");
  const [kind, setKind] = useState<string>("");
  const [agreed, setAgreed] = useState(false);
  const [source, setSource] = useState<string>(""); // a finished edit's footage instead of an upload
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftName, setDraftName] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([engine<Style[]>("styles"), engine<Summary[]>("projects")]);
    if (s.ok) setStyles(s.data);
    else setError(s.error);
    if (p.ok) setEdits([...p.data].sort((a, b) => b.updated_at - a.updated_at).slice(0, 12));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      void load();
      if (from) setDraftName(readDraft()?.files.find((f) => f.id === from)?.name ?? "your video");
    }, 0);
    return () => clearTimeout(t);
  }, [load, from]);

  const uploaded = up.items.find((i) => i.state === "ready")?.uploadId;
  const video = from ? { upload_id: from } : uploaded ? { upload_id: uploaded } : source ? { project_id: source } : null;

  async function begin() {
    if (!video || !agreed) return setError(video ? "Tick the box so your answers may be used." : "Choose a video for the examples.");
    setBusy(true);
    setError(null);
    const r = await engine<Style>("styles", "POST", { name, context: kind, consent: true, ...video });
    if (r.ok) return router.push(`/genesis/style/${r.data.profile_id}${from ? "?back=new" : ""}`);
    setBusy(false);
    setError(r.status === 404 ? "That video is no longer on the server. Add it again." : r.error);
  }

  return (
    <div>
      <Eyebrow code="DNA">Era DNA</Eyebrow>
      <h1 className="t-h1 mt-5">Your taste, kept.</h1>
      <p className="t-lead mt-5 max-w-2xl text-muted">
        You see two versions of the same moment from your own video and pick the one you would post. After 8 to 12 pairs, every edit starts from what you chose.
      </p>

      {styles?.length ? (
        <section aria-labelledby="mine" className="mt-12">
          <h2 id="mine" className="t-h3">Your styles</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="styles">
            {styles.map((s) => {
              const says = s.lines.filter((l) => l.says && l.says !== "No strong preference").sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 4);
              return (
                <li key={s.profile_id}>
                  <Link href={`/genesis/style/${s.profile_id}`} className="block h-full rounded-[var(--radius-lg)] border border-line p-5 transition-colors hover:border-line-strong">
                    <span className="font-display text-xl font-semibold">{s.name}</span>
                    <span className="mt-1 block text-sm text-muted">{KIND_NAME[s.context]}{s.enabled ? "" : ", switched off"}</span>
                    <span className="mt-4 block text-sm">{says.length ? says.map((l) => l.says).join(". ") + "." : "Test not finished"}</span>
                    {s.suggestions.length ? <span className="mt-3 block text-sm text-accent-ink">Has a question for you</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="new-style" className="mt-12 grid gap-10 border-t border-line pt-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 id="new-style" className="t-h3">{styles?.length ? "Add another style" : "Start with one of your videos"}</h2>
          <div className="mt-5">
            {from ? (
              <p className="frame px-4 py-3 text-sm">The examples will be made from <strong className="font-medium">{draftName ?? "your video"}</strong>.</p>
            ) : (
              <>
                <Dropzone items={up.items} onAdd={up.add} onRemove={up.remove} onRetry={up.retry} multiple={false} disabled={busy} />
                {edits.length && !up.items.length ? (
                  <div className="mt-4">
                    <label htmlFor="source" className="text-sm text-muted">Or use the footage of an edit</label>
                    <select id="source" value={source} onChange={(e) => setSource(e.target.value)} className="mt-2 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3">
                      <option value="">Choose an edit</option>
                      {edits.map((p) => <option key={p.project_id} value={p.project_id}>{p.instruction || "Automatic edit"} ({new Date(p.updated_at * 1000).toLocaleDateString()})</option>)}
                    </select>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div>
            <label htmlFor="style-name" className="t-label block text-muted">Name</label>
            <input id="style-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="mt-3 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3" />
          </div>
          <ChoiceGroup legend="Use it for" options={KINDS} value={kind as (typeof KINDS)[number]["id"]} onChange={setKind} />
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" data-testid="consent" />
            Use my answers to shape my own edits. They are not shared and not used to train anything else.
          </label>
          <div>
            <Button size="lg" arrow className="w-full" onClick={() => void begin()} disabled={busy || !video || !agreed} aria-busy={busy}>
              {busy ? "Starting" : "Start the test"}
            </Button>
            {error ? <p role="alert" className="field-error">{error}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
