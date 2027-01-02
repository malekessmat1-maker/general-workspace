"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { ConfirmButton } from "./ConfirmButton";
import { engine, type OwnWord } from "./engine";
import { Say, useSay } from "./Room";

const field = "mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 text-base sm:text-sm placeholder:text-muted";

function Row({ word, onChange, onRemove }: { word: OwnWord; onChange: (w: OwnWord) => void; onRemove: () => void }) {
  const L = useSay();
  const [text, setText] = useState(word.text);
  const [say, setSay] = useState(word.say);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function save() {
    if (!text.trim() || (text.trim() === word.text && say.trim() === word.say)) return;
    const r = await engine<OwnWord>(`words/${word.id}`, "PUT", { text: text.trim(), say: say.trim() });
    setError(r.ok ? null : r.error);
    setSaved(r.ok);
    if (r.ok) onChange(r.data);
  }
  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") void save();
  };
  return (
    <li className="py-4" data-testid="own-word" data-id={word.id}>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">{L("Written like this")}<input dir="auto" value={text} maxLength={60} spellCheck={false} onChange={(e) => { setText(e.target.value); setSaved(false); }} onBlur={() => void save()} onKeyDown={keys} className={field} /></label>
        <label className="text-sm">{L("Said like this")} <span className="text-muted">{L("(only for ready-made voices)")}</span><input dir={say ? "auto" : undefined} value={say} maxLength={60} spellCheck={false} placeholder={L("Leave empty if it reads as written")} onChange={(e) => { setSay(e.target.value); setSaved(false); }} onBlur={() => void save()} onKeyDown={keys} className={field} /></label>
        <ConfirmButton ask={L("Remove it")} onConfirm={onRemove}>{L("Remove")}</ConfirmButton>
      </div>
      {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
      <p className="mt-2 text-xs text-muted" aria-live="polite">{saved ? L("Saved. ") : ""}{word.heard.length ? <><Say k="Once heard as {0}." v={[<span key="h" dir="auto">{word.heard.join(", ")}</span>]} /></> : null}</p>
    </li>
  );
}

/** The customer's own names and words: every next recording is written with them. */
export function WordsRoom() {
  const L = useSay();
  const [words, setWords] = useState<OwnWord[] | null | "off">(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const r = await engine<OwnWord[]>("words");
    if (r.ok) setWords(r.data);
    else if (r.status === 404) setWords("off");
    else setError(r.error);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setAdding(true);
    const r = await engine<OwnWord>("words", "POST", { text: text.trim() });
    setAdding(false);
    setError(r.ok ? null : r.error);
    if (!r.ok) return;
    setText("");
    setWords((all) => (all && all !== "off" ? [...all.filter((w) => w.id !== r.data.id), r.data] : all));
  }
  async function remove(id: string) {
    const r = await engine(`words/${id}`, "DELETE");
    if (!r.ok) return setError(r.error);
    setWords((all) => (all && all !== "off" ? all.filter((w) => w.id !== id) : all));
  }

  return (
    <div className="max-w-3xl">
      <Eyebrow code="NAMES">{L("Your names and words")}</Eyebrow>
      <h1 className="t-h1 mt-5">{L("Spelled the way you spell it.")}</h1>
      <p className="t-lead mt-5 text-muted">{L("Your name, your guests, your products. When your next recording says one of them, the captions write it like this.")}</p>
      {words === "off" ? <p className="mt-10 text-muted">{L("Your own words are not switched on.")}</p> : (
        <>
          <form onSubmit={(e) => void add(e)} className="mt-10 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-sm">{L("A name or a word")}<input dir="auto" value={text} maxLength={60} spellCheck={false} placeholder="Supabase" onChange={(e) => setText(e.target.value)} className={field} data-testid="new-word" /></label>
            <Button type="submit" disabled={adding || !text.trim()}>{L("Add it")}</Button>
          </form>
          {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
          {words === null ? (error ? null : <div className="skeleton mt-8 h-32 rounded-[var(--radius-lg)]" role="status" aria-label={L("Loading your words")} />) : words.length ? (
            <ul className="mt-8 divide-y divide-line border-y border-line" data-testid="own-words">
              {[...words].reverse().map((w) => <Row key={w.id} word={w} onChange={(n) => setWords((all) => (all && all !== "off" ? all.map((x) => (x.id === n.id ? n : x)) : all))} onRemove={() => void remove(w.id)} />)}
            </ul>
          ) : <p className="mt-8 text-muted">{L("Nothing here yet. Names you correct while an edit is made are added here if you leave “Remember them” ticked.")}</p>}
          <p className="mt-8 text-sm text-muted">{L("Only your recordings use these. A word goes in only where the recording really sounds like it.")}</p>
        </>
      )}
    </div>
  );
}
