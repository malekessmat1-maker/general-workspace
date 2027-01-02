"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { StyleTells } from "./StyleTells";
import { Dropzone, useUploads } from "./Uploads";
import { engine, readDraft, type Style, type Summary } from "./engine";
import { day, inShort, STYLE_KINDS, usedWhen } from "./styles";
import { Say, useSay, useTongue } from "./Room";
import { say, type Tongue } from "./say";

const named = (p: Summary, tongue: Tongue) => `${p.instruction || say(tongue, "Automatic edit")} (${day(p.updated_at, tongue)})`;
const FIELD = "h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3";

/** The look of a finished edit becomes a style: no test, no questions. */
function KeepLook({ edits }: { edits: Summary[] }) {
  const L = useSay();
  const tongue = useTongue();
  const router = useRouter();
  const [id, setId] = useState(edits[0].project_id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function keep() {
    setBusy(true);
    const r = await engine<Style>("styles/from-edit", "POST", { project_id: id });
    if (r.ok) return router.push(`/genesis/style/${r.data.profile_id}`);
    setBusy(false);
    setError(r.error);
  }
  return (
    <div data-testid="keep-look">
      <h3 className="font-medium">{L("From an edit you like")}</h3>
      <p className="mt-1 text-sm text-muted">{L("Its captions, colours, music, graphics and camera are kept as they are. In an edit you can also just write “Keep this version as my style”.")}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label htmlFor="liked" className="sr-only">{L("The edit you like")}</label>
        <select id="liked" value={id} disabled={busy} onChange={(e) => setId(e.target.value)} className={`${FIELD} min-w-0 flex-1`}>
          {edits.map((p) => <option key={p.project_id} value={p.project_id}>{named(p, tongue)}</option>)}
        </select>
        <Button variant="ink" disabled={busy} aria-busy={busy} onClick={() => void keep()}>{L("Keep its look")}</Button>
      </div>
      {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
    </div>
  );
}

/** Era DNA: the customer's styles, and starting the test for a new one on their own video. */
export function StyleHome() {
  const L = useSay();
  const tongue = useTongue();
  const router = useRouter();
  const from = useSearchParams().get("from");
  const up = useUploads();
  const [styles, setStyles] = useState<Style[] | null>(null);
  const [edits, setEdits] = useState<Summary[]>([]);
  const [name, setName] = useState(L("My style"));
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
      if (from) setDraftName(readDraft()?.files.find((f) => f.id === from)?.name ?? null);
    }, 0);
    return () => clearTimeout(t);
  }, [load, from]);

  const every = styles?.find((s) => s.every_film);
  const mine = styles?.filter((s) => !s.every_film) ?? [];
  const liked = edits.filter((p) => p.state === "reviewing" || p.state === "completed");
  const uploaded = up.items.find((i) => i.state === "ready" && i.sound !== false)?.uploadId;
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
      <h1 className="t-h1 mt-5">{L("Your taste, kept.")}</h1>
      <p className="t-lead mt-5 max-w-2xl text-muted">
        {L("Your edits can start from a look you like: one you keep from a finished edit, or one you find in a short test. What you write for an edit always comes first.")}
      </p>

      {every?.tells?.length || every?.can_go_back ? (
        <section aria-labelledby="every" className="mt-12 max-w-2xl" data-testid="every-film">
          <h2 id="every" className="t-h3">{L("In every edit")}</h2>
          <p className="mb-4 mt-2 text-sm text-muted">
            {every.tells?.length ? L("You asked for this with words like “always” or “from now on”. It counts for new edits, whatever style they start from.") : L("Nothing at the moment. Write “always” or “from now on” in an edit to add something.")}
            {every.enabled ? "" : L(" It is switched off.")}
          </p>
          <StyleTells style={every} onChange={() => void load()} />
        </section>
      ) : null}

      {mine.length ? (
        <section aria-labelledby="mine" className="mt-12">
          <h2 id="mine" className="t-h3">{L("Your styles")}</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="styles">
            {mine.map((s) => (
              <li key={s.profile_id}>
                <Link
                  href={`/genesis/style/${s.profile_id}`} data-new-films={s.for_new_films || undefined}
                  className={`block h-full rounded-[var(--radius-lg)] border p-5 transition-colors hover:border-line-strong ${s.for_new_films ? "border-accent" : "border-line"}`}
                >
                  <span dir="auto" className="block font-display text-xl font-semibold">{s.name}</span>
                  <span className={`mt-1 block text-sm ${s.for_new_films ? "text-accent-ink" : "text-muted"}`}>{L(usedWhen(s))}</span>
                  {s.context ? <span className="mt-1 block text-sm text-muted">{L(STYLE_KINDS.find((k) => k.id === s.context)?.label ?? "")}</span> : null}
                  <span dir="auto" className="mt-4 block text-sm">{inShort(s, L) || (s.from_edit ? L("Says nothing yet") : L("Test not finished"))}</span>
                  {s.suggestions.length ? <span className="mt-3 block text-sm text-accent-ink">{L("Has a question for you")}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {liked.length && !from ? <section className="mt-12 max-w-2xl"><KeepLook edits={liked} /></section> : null}

      <section aria-labelledby="new-style" className="mt-12 grid gap-10 border-t border-line pt-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 id="new-style" className="t-h3">{L("Find your style in a short test")}</h2>
          <p className="mt-2 max-w-prose text-sm text-muted">{L("You see two versions of the same moment from your own video and pick the one you would post. It takes 8 to 12 pairs, about two minutes.")}</p>
          <div className="mt-5">
            {from ? (
              <p className="frame px-4 py-3 text-sm"><Say k="The examples will be made from {0}." v={[<strong key="n" className="font-medium">{draftName ?? L("your video")}</strong>]} /></p>
            ) : (
              <>
                <Dropzone items={up.items} onAdd={up.add} onRemove={up.remove} onRetry={up.retry} multiple={false} disabled={busy} />
                {edits.length && !up.items.length ? (
                  <div className="mt-4">
                    <label htmlFor="source" className="text-sm text-muted">{L("Or use the footage of an edit")}</label>
                    <select id="source" value={source} onChange={(e) => setSource(e.target.value)} className={`${FIELD} mt-2`}>
                      <option value="">{L("Choose an edit")}</option>
                      {edits.map((p) => <option key={p.project_id} value={p.project_id}>{named(p, tongue)}</option>)}
                    </select>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div>
            <label htmlFor="style-name" className="t-label block text-muted">{L("Name")}</label>
            <input id="style-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={`${FIELD} mt-3`} />
          </div>
          <div>
            <label htmlFor="style-kind" className="t-label block text-muted">{L("Use it for")}</label>
            <select id="style-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={`${FIELD} mt-3`}>
              {STYLE_KINDS.map((k) => <option key={k.id} value={k.id}>{L(k.label)}</option>)}
            </select>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" data-testid="consent" />
            {L("Use my answers to shape my own edits. They are not shared and not used to train anything else.")}
          </label>
          <div>
            <Button size="lg" arrow className="w-full" onClick={() => void begin()} disabled={busy || !video || !agreed} aria-busy={busy}>
              {busy ? L("Starting") : L("Start the test")}
            </Button>
            {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
