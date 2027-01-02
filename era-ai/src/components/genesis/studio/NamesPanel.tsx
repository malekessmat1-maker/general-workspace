"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { engine, type NameAsked, type Names, type NamesAnswered } from "./engine";
import { useSay } from "./Room";

/** The sentence a name was heard in, with the name marked. */
function Heard({ ask }: { ask: NameAsked }) {
  const at = ask.sentence.indexOf(ask.text);
  return (
    <p dir="auto" className="mt-1.5 text-xs text-muted">
      {at < 0 ? ask.sentence : <>{ask.sentence.slice(0, at)}<mark className="bg-transparent font-medium text-ink underline decoration-accent decoration-2 underline-offset-2">{ask.text}</mark>{ask.sentence.slice(at + ask.text.length)}</>}
    </p>
  );
}

/**
 * "Did we spell these right?": up to six names the recording may have been misheard on. Nothing waits for an answer.
 * `step` is where the first edit is: the names are known once the listening is over. Hidden when the engine has no such thing.
 */
export function NamesPanel({ id, step, making, disabled, onSaved }: { id: string; step: string; making: boolean; disabled: boolean; onSaved: (film: NamesAnswered["film"]) => Promise<void> }) {
  const L = useSay();
  const [names, setNames] = useState<Names | "off" | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [remember, setRemember] = useState(true);
  const [state, setState] = useState<"" | "saving" | NamesAnswered["film"] | { error: string }>("");
  const off = names === "off";
  const saved = typeof state === "string" && state !== "" && state !== "saving" && !!names && names !== "off" && !names.ask.length;
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!saved) return;
    said.current?.focus({ preventScroll: true }); // the button that had the focus is gone, and the page is shorter now
    said.current?.scrollIntoView({ block: "center" });
  }, [saved]);

  const load = useCallback(async () => {
    const r = await engine<Names>(`projects/${id}/names`);
    if (r.ok) setNames(r.data);
    else if (r.status === 404) setNames("off");
  }, [id]);
  useEffect(() => {
    if (off) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load, step, off]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!names || names === "off") return;
    setState("saving");
    const answers = names.ask.map((a) => ({ id: a.id, text: (text[a.id] ?? a.text).trim() || a.text }));
    const r = await engine<NamesAnswered>(`projects/${id}/names`, "POST", { answers, remember });
    if (!r.ok) {
      setState({ error: r.error });
      if (r.status === 409) void load(); // answered in another window: show what is left
      return;
    }
    setNames(r.data);
    setState(r.data.film);
    await onSaved(r.data.film);
  }

  if (!names || names === "off") return null;
  if (saved)
    return (
      <p ref={said} tabIndex={-1} role="status" className="text-sm text-muted" data-testid="names-saved">
        {state === "needs_new_version" ? (making ? L("Thank you. The spelling is put right as soon as this edit is finished.") : L("Thank you. The spelling is being put right.")) : L("Thank you. Your edit writes them this way.")}
      </p>
    );
  if (!names.ask.length) return null;

  const changed = names.ask.some((a) => (text[a.id] ?? a.text).trim() !== a.text);
  const busy = state === "saving" || disabled;
  const form = (
    <form onSubmit={(e) => void save(e)}>
      <p className="mt-1 text-sm text-muted">{L("Names are easy to mishear. Correct the wrong ones and leave the rest.")}{making ? L(" Your edit goes on in the meantime.") : ""}</p>
      <ul className="mt-4 flex flex-col gap-4">
        {names.ask.map((a, k) => (
          <li key={a.id}>
            <input
              aria-label={L("Name {0}, heard as {1}", k + 1, a.text)} value={text[a.id] ?? a.text} dir="auto" maxLength={60} disabled={busy} autoComplete="off" spellCheck={false}
              onChange={(e) => setText((all) => ({ ...all, [a.id]: e.target.value }))}
              className="h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 font-medium"
            />
            <Heard ask={a} />
            {a.suggest.length ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {L("Or is it")}
                {a.suggest.map((s) => (
                  <button key={s} type="button" dir="auto" disabled={busy} onClick={() => setText((all) => ({ ...all, [a.id]: s }))} className={cn("min-h-8 rounded-full border px-3 text-ink-2 hover:bg-surface", text[a.id] === s ? "border-accent" : "border-line")}>{s}</button>
                ))}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={remember} disabled={busy} onChange={(e) => setRemember(e.target.checked)} className="size-5 shrink-0 accent-[var(--accent)]" />
        {L("Remember them for my next recordings")}
      </label>
      {typeof state === "object" ? <p role="alert" className="field-error">{L(state.error)}</p> : null}
      <Button type="submit" variant="outline" className="mt-2" disabled={busy} aria-busy={state === "saving"}>{changed ? L("Save the names") : L("They are all right")}</Button>
    </form>
  );
  const box = "rounded-[var(--radius-lg)] border border-line p-5";
  if (making)
    return (
      <section className={box} aria-labelledby="names-title" data-testid="names">
        <h2 id="names-title" className="font-medium">{L("Did we spell these right?")}</h2>
        {form}
      </section>
    );
  return (
    <details className={box} data-testid="names">
      <summary className="cursor-pointer text-sm"><span className="font-medium">{L("Did we spell these right?")}</span> <span className="text-muted" dir="auto">{names.ask.map((a) => a.text).join(", ")}</span></summary>
      {form}
    </details>
  );
}
