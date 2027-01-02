"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dropzone, useUploads } from "./Uploads";
import { engine, type Reference, type References } from "./engine";
import { useSay, useTongue } from "./Room";
import { Since } from "./Since";

const LABEL: Record<string, string> = {
  direction: "Overall look", accents: "Colours", "a colour for each speaker": "A colour for each speaker", opening: "Opening",
  "a card before each chapter": "Chapter cards", "a board beside the speaker": "Boards", "pictures and cards per 10 s": "Pictures and cards", camera: "Camera and pace",
};

const LOOK: Record<string, string> = {
  personal_letter: "personal letter, words beside the speaker", cinematic_documentary: "calm documentary", minimal_business: "clean and minimal",
  high_energy_creator: "high energy", technology_commercial: "modern commercial",
};

/** What was chosen, in words. Exact measurements stay one step away for whoever wants them. */
function said(choice: string, value: unknown, L: (key: string, ...v: (string | number)[]) => string): string {
  if (choice === "direction") return L(LOOK[String(value)] ?? String(value).replaceAll("_", " "));
  if (choice === "camera") return L(value === "still" ? "long, still shots" : "quick cuts");
  if (choice === "pictures and cards per 10 s") return L("about {0} every 10 seconds", String(value));
  if (choice === "a card before each chapter" || value === true) return L("yes");
  return Array.isArray(value) ? "" : String(value);
}

/** Where the example stands. An edit never starts without an example that was given: it waits for it, or says why not. */
export type ExampleState = "none" | "sending" | "rights" | "studying" | "ready" | "failed";

/**
 * "Edit it like this film": the customer adds an example they may use, Genesis measures how it is edited and forgets the
 * film. Shown only when the engine offers it.
 */
export function ReferencePicker({ value, onChange, adding, onAdding, onOffered, onState, disabled }: {
  value: string | null; onChange: (id: string | null) => void;
  /** The form for a new example is open. */
  adding: boolean; onAdding: (open: boolean) => void;
  /** Called when examples can be used here. */
  onOffered: () => void;
  /** Told each time the example gets one step further. */
  onState: (s: ExampleState, name?: string) => void; disabled?: boolean;
}) {
  const L = useSay();
  const tongue = useTongue();
  const [list, setList] = useState<References | null>(null);
  const [off, setOff] = useState(false); // example films cannot be used here
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const up = useUploads();
  const { setItems } = up;

  const load = useCallback(async () => {
    const r = await engine<References>("references");
    if (r.ok) {
      setList(r.data);
      onOffered();
    } else if (r.status === 404) {
      setList(null);
      setOff(true);
    }
  }, [onOffered]);
  const measuring = list?.waiting.some((w) => w.status === "measuring") ?? false;
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const again = measuring ? setInterval(() => void load(), 2500) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [load, measuring]);

  const film = up.items[0];
  const mineNow = list?.waiting.find((w) => w.reference_id === value);
  const state: ExampleState = film
    ? film.state === "failed" || film.sound === false || error ? "failed" : film.state !== "ready" ? "sending" : agreed ? "studying" : "rights"
    : mineNow ? (mineNow.status === "failed" ? "failed" : "studying") : value ? (list || off ? "ready" : "studying") : "none";
  const sent = film && film.state !== "failed" ? film.name : undefined;
  useEffect(() => onState(state, sent), [state, sent, onState]);
  // an example chosen before a refresh, and forgotten or thrown away since: said, never quietly left out
  const missing = Boolean(value && (off || (list && !mineNow && !list.references.some((r) => r.reference_id === value))));
  useEffect(() => {
    if (!missing) return;
    const t = setTimeout(() => {
      onChange(null);
      setError("The example film you had chosen is no longer here. Choose another one, or go on without it.");
    }, 0);
    return () => clearTimeout(t);
  }, [missing, onChange]);
  async function measure(uploadId: string, title: string) {
    setSending(true);
    setError(null);
    const r = await engine<Reference>("references", "POST", { upload_id: uploadId, name: title.replace(/\.[^.]+$/, "").slice(0, 60) || "Example film", rights: true });
    if (!r.ok) {
      setSending(false);
      return setError(r.error);
    }
    await load(); // first the list that says it is being studied, so that it is never taken for finished
    setSending(false);
    setItems([]);
    onAdding(false);
    setAgreed(false);
    onChange(r.data.reference_id);
  }
  // the film is here and they may use it: nothing else to press
  const go = film?.state === "ready" && film.sound !== false && agreed && !sending && !error ? film.uploadId : undefined;
  const title = film?.name ?? "";
  useEffect(() => {
    if (!go) return;
    const t = setTimeout(() => void measure(go, title), 0);
    return () => clearTimeout(t);
  }, [go]); // eslint-disable-line react-hooks/exhaustive-deps -- once for each film

  if (!list) return null;
  const chosen = list.references.find((r) => r.reference_id === value);

  async function forget(id: string) {
    const r = await engine<{ deleted: boolean }>(`references/${id}`, "DELETE");
    if (!r.ok) return setError(r.error);
    if (value === id) onChange(null);
    await load();
  }

  return (
    <section aria-labelledby="reference-title" data-testid="reference">
      <h2 id="reference-title" className="t-label text-muted">{L("Edit it like another film")}</h2>
      {list.references.length ? (
        <select
          aria-labelledby="reference-title" value={chosen ? chosen.reference_id : ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}
          className="mt-3 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3"
        >
          <option value="">{L("No example")}</option>
          {list.references.map((r) => <option key={r.reference_id} value={r.reference_id}>{r.name}</option>)}
        </select>
      ) : null}
      {list.waiting.map((w) => (
        <p key={w.reference_id} role="status" className="mt-3 flex items-center justify-between gap-3 text-sm">
          {w.status === "failed" ? (
            <>
              <span className="text-danger">{w.name}: {w.problem}.</span>
              <button type="button" className="underline underline-offset-4" onClick={() => void forget(w.reference_id)}>{L("Remove")}</button>
            </>
          ) : <span className="text-muted">{L("Studying how \"{0}\" is edited. You can keep writing.", w.name)} <Since at={w.since} /></span>}
        </p>
      ))}
      {chosen?.style ? (
        <div className="mt-3 text-sm" data-testid="reference-why">
          <details>
            <summary className="cursor-pointer text-ink-2">{L("What it learned from this film")}</summary>
            <dl className="mt-2 flex flex-col gap-1.5">
              {chosen.style.why.map((w) => (
                <div key={w.choice}>
                  <dt className="inline font-medium">{L(LABEL[w.choice] ?? w.choice)}: </dt>
                  <dd className="inline">
                    {said(w.choice, w.value, L)}
                    {Array.isArray(w.value) ? w.value.map((c) => <span key={String(c)} aria-hidden className="me-1 inline-block size-3 rounded-full border border-line align-middle" style={{ background: String(c) }} />) : null}
                    <span className="block text-xs text-muted">{L("Measured: {0}.", w.measured)}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-muted">{L("It will not imitate {0}. No words, pictures, music or voices are copied.", chosen.style.cannot_follow.join(tongue === "ar" ? " أو " : " or "))}</p>
          </details>
          <button type="button" className="mt-2 text-muted underline underline-offset-4" disabled={disabled} onClick={() => void forget(chosen.reference_id)}>{L("Forget this example")}</button>
        </div>
      ) : null}
      {adding ? (
        <div className="mt-3 rounded-[var(--radius-lg)] border border-line p-4">
          <Dropzone items={up.items} onAdd={up.add} onRemove={up.remove} onRetry={up.retry} multiple={false} disabled={disabled || sending} testid="reference-input" />
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" data-testid="reference-rights" />
            <span>{L(list.rights_text)}</span>
          </label>
          {state === "rights" ? <p className="field-hint" role="status">{L("Tick the box and Era starts learning from it.")}</p> : null}
          <div className="mt-4 flex gap-2">
            {error ? <Button variant="outline" type="button" onClick={() => setError(null)}>{L("Try again")}</Button> : null}
            <Button variant="ghost" type="button" onClick={() => { setError(null); setAgreed(false); up.items.forEach((i) => up.remove(i.key)); onAdding(false); }}>{L("Cancel")}</Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" type="button" className="mt-3" disabled={disabled || measuring} onClick={() => onAdding(true)}>{L("Add an example film")}</Button>
      )}
      {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
    </section>
  );
}
