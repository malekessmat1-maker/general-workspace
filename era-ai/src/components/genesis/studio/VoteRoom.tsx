"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { clock, engine, fileUrl } from "./engine";
import {
  answeredIn, choices, firstOpen, keepUnsent, keyOf, outbox, readUnsent, type BlindSet, type Moment, type Pair, type Question, type SetRow, type Side, type State, type Vote,
} from "./votes";

const SIDES = ["A", "B"] as const;
const go = (set?: string, pair?: string) => window.history.pushState(null, "", set ? `?set=${set}${pair ? `&pair=${pair}` : ""}` : window.location.pathname);

/**
 * Two edits of the same recording side by side, and which one is better. Every click is on the engine's disk before the
 * page says "Saved". Who made which edit is not known here, and no count is shown: it would lean on the next answer.
 */
export function VoteRoom() {
  const query = useSearchParams();
  const wanted = query.get("set");
  const [sets, setSets] = useState<SetRow[] | null | "none">(null);
  const [open, setOpen] = useState<{ set: BlindSet; mine: Vote[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (id: string | null) => {
    const r = id ? await engine<{ set: BlindSet; mine: Vote[] }>(`blind/${encodeURIComponent(id)}`) : await engine<{ sets: SetRow[] }>("blind");
    setError(null);
    if (!r.ok) return r.status === 404 ? setSets("none") : setError(r.error);
    if ("sets" in r.data) {
      setOpen(null);
      setSets(r.data.sets.length ? r.data.sets : "none");
    } else setOpen(r.data);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(wanted), 0);
    return () => clearTimeout(t);
  }, [load, wanted]);

  if (error) return <div className="max-w-3xl"><p role="alert" className="field-error">{error}</p><Button variant="outline" className="mt-4" onClick={() => void load(wanted)}>Try again</Button></div>;
  if (wanted && open?.set.id === wanted) return <Comparison key={wanted} set={open.set} mine={open.mine} at={query.get("pair")} />;
  return (
    <div className="max-w-3xl">
      <Eyebrow code="COMPARE">Private comparisons</Eyebrow>
      <h1 className="t-h1 mt-5">Which edit is better?</h1>
      <p className="t-lead mt-5 text-muted">Two edits of the same recording, side by side. Nothing here tells you who or what made them, so your answer is about the film alone.</p>
      {sets === "none" ? <p className="mt-10 text-muted">There is no comparison waiting for you.</p> : sets === null || wanted ? (
        <div className="skeleton mt-10 h-32 rounded-[var(--radius-lg)]" role="status" aria-label="Loading the comparisons" />
      ) : (
        <ul className="mt-10 divide-y divide-line border-y border-line" data-testid="blind-sets">
          {sets.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div>
                <h2 className="font-medium">{s.name}</h2>
                <p className="mt-1 text-sm text-muted">{s.pairs} {s.pairs === 1 ? "pair" : "pairs"}, made on {s.made}. {s.answered >= s.asked ? "All answered." : `${s.answered} of ${s.asked} questions answered.`}</p>
              </div>
              <Button variant={s.answered >= s.asked ? "outline" : "primary"} onClick={() => go(s.id)}>{s.answered >= s.asked ? "Look again" : s.answered ? "Go on" : "Start"}</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Comparison({ set, mine, at }: { set: BlindSet; mine: Vote[]; at: string | null }) {
  const [votes, setVotes] = useState<Record<string, Vote>>(() => Object.fromEntries(mine.map((v) => [keyOf(v.pair, v.question), v])));
  const [states, setStates] = useState<Record<string, State>>({});
  const [first] = useState(() => firstOpen(set, votes));
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useMemo(
    () => outbox({
      send: (v) => engine(`blind/${set.id}/votes`, "POST", v),
      tell: (key, state) => setStates((all) => ({ ...all, [key]: state })),
      keep: (unsent) => keepUnsent(set.id, unsent),
    }),
    [set.id],
  );
  const say = useCallback((v: Vote) => {
    setVotes((all) => ({ ...all, [keyOf(v.pair, v.question)]: v }));
    box.put(v);
  }, [box]);

  // answers this tab could not send before it was loaded again
  useEffect(() => {
    const t = setTimeout(() => readUnsent(set.id).forEach(say), 0);
    return () => clearTimeout(t);
  }, [say, set.id]);
  useEffect(() => {
    const stay = (e: BeforeUnloadEvent) => {
      if (box.unsent) e.preventDefault();
    };
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [box]);

  const n = Math.max(0, set.pairs.findIndex((p) => p.id === (at ?? first)));
  const pair = set.pairs[n];
  const done = set.pairs.every((p) => answeredIn(set, p.id, votes) === set.questions.length);
  const waiting = Object.values(states).some((s) => s.is === "waiting");
  function show(k: number) {
    go(set.id, set.pairs[k].id);
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <div data-testid="comparison" data-pair={pair.id} data-unsaved={Object.values(states).some((s) => s.is === "saving" || s.is === "waiting")}>
      <button type="button" onClick={() => go()} className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> All comparisons</button>
      <h1 ref={heading} tabIndex={-1} className="t-h2 outline-none">Pair {n + 1} of {set.pairs.length}</h1>
      <p className="mt-2 text-muted">Recording: <span dir="auto">{pair.recording}</span>. The request was <q dir="auto" className="text-ink">{pair.instruction}</q></p>
      <nav aria-label="Pairs" className="mt-5">
        <ol className="flex flex-wrap gap-2">
          {set.pairs.map((p, k) => {
            const all = answeredIn(set, p.id, votes) === set.questions.length;
            return (
              <li key={p.id}>
                <button type="button" onClick={() => show(k)} aria-current={k === n ? "step" : undefined} aria-label={`Pair ${k + 1}${all ? ", all answered" : ""}`}
                  className={cn("inline-flex size-11 items-center justify-center rounded-full border text-sm", k === n ? "border-ink bg-ink text-bg" : "border-line-strong hover:border-ink")}>
                  {all ? <Check className="size-4" aria-hidden /> : k + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <PairView key={pair.id} set={set} pair={pair} votes={votes} states={states} onSay={say} />
      {waiting ? <p role="alert" className="field-error">Some answers have not reached Era yet. Keep this page open: they are sent again by themselves.</p> : null}
      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Button variant="outline" disabled={n === 0} onClick={() => show(n - 1)}><ArrowLeft className="size-4" aria-hidden /> Previous pair</Button>
        <Button disabled={n === set.pairs.length - 1} onClick={() => show(n + 1)}>Next pair <ArrowRight className="size-4" aria-hidden /></Button>
        <p className="text-sm text-muted" role="status">{done ? "Every question is answered. Thank you. You can still change an answer." : `${answeredIn(set, pair.id, votes)} of ${set.questions.length} answered here.`}</p>
      </div>
    </div>
  );
}

function PairView({ set, pair, votes, states, onSay }: { set: BlindSet; pair: Pair; votes: Record<string, Vote>; states: Record<string, State>; onSay: (v: Vote) => void }) {
  const films = useRef<Record<Side, HTMLVideoElement | null>>({ A: null, B: null });
  const [broken, setBroken] = useState<Side | null>(null);
  const other = (s: Side) => films.current[s === "A" ? "B" : "A"];
  /** One film speaks at a time, and both are as loud as each other. */
  function level(s: Side) {
    const me = films.current[s], it = other(s);
    if (!me || !it) return;
    if (it.volume !== me.volume) it.volume = me.volume;
    if (it.muted !== me.muted) it.muted = me.muted;
  }
  const seek = (m: Moment) => {
    const f = films.current[m.side];
    if (!f) return;
    f.currentTime = m.t;
    f.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  return (
    <>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {SIDES.map((s) => (
          <figure key={s}>
            <figcaption className="t-h3 mb-2">{s}</figcaption>
            <video
              ref={(v) => { films.current[s] = v; }} src={`${fileUrl(`blind/${set.id}/films/${pair[s].file}`)}#t=0.001`} controls playsInline preload="metadata" aria-label={`Film ${s}`}
              onPlay={() => other(s)?.pause()} onVolumeChange={() => level(s)} onError={() => setBroken(s)}
              className="max-h-[72vh] w-full rounded-[var(--radius-lg)] bg-[var(--screen)] object-contain"
            />
          </figure>
        ))}
      </div>
      {broken ? <p role="alert" className="field-error">Film {broken} could not be loaded. Load the page again.</p> : null}
      <ol className="mt-10 divide-y divide-line border-y border-line">
        {set.questions.map((q) => {
          const key = keyOf(pair.id, q.id);
          return (
            <li key={q.id} className="py-6" data-testid="question" data-id={q.id}>
              <Asked q={q} answers={set.answers} pair={pair.id} vote={votes[key]} state={states[key]} onSay={onSay} onSeek={seek} now={(s) => films.current[s]?.currentTime ?? 0} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Asked({ q, answers, pair, vote, state, onSay, onSeek, now }: {
  q: Question; answers: string[]; pair: string; vote?: Vote; state?: State; onSay: (v: Vote) => void; onSeek: (m: Moment) => void; now: (s: Side) => number;
}) {
  const [note, setNote] = useState(vote?.comment ?? "");
  const [open, setOpen] = useState(Boolean(vote?.comment || vote?.moments.length));
  const typed = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moments = vote?.moments ?? [];
  const rest = () => {
    if (typed.current) clearTimeout(typed.current); // what is sent now holds the note as it stands
    typed.current = null;
  };
  function put(more: Partial<Vote>) {
    rest();
    onSay({ pair, question: q.id, answer: vote?.answer ?? "", comment: note.trim(), moments, ...more });
  }
  function save(text: string) {
    rest();
    if (vote && text.trim() !== vote.comment) put({ comment: text.trim() });
  }
  function write(text: string) {
    setNote(text);
    rest();
    typed.current = setTimeout(() => save(text), 1000);
  }
  const mark = (side: Side) => put({ moments: [...moments, { side, t: Math.round(now(side) * 10) / 10 }] });

  return (
    <>
      <p aria-hidden className="mb-3 font-medium">{q.ask}</p>
      <ChoiceGroup legend={q.ask} legendHidden options={choices(q, answers)} value={vote?.answer ?? ""} onChange={(answer) => put({ answer })} />
      <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {vote ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">{open ? "Close the note" : "Add a note"}</button> : null}
        <span aria-live="polite" className={state?.is === "waiting" || state?.is === "refused" ? "text-danger" : "text-muted"}>
          {state?.is === "saving" ? "Saving" : state?.is === "saved" ? "Saved" : state?.is === "waiting" ? "Not saved yet. Trying again" : state?.is === "refused" ? `Not saved: ${state.error}` : vote ? "Saved" : ""}
        </span>
      </div>
      {vote && open ? (
        <div className="mt-2 max-w-2xl">
          <label className="text-sm">What made you say so? <span className="text-muted">(if you like)</span>
            <textarea rows={2} maxLength={2000} dir="auto" value={note} onChange={(e) => write(e.target.value)} onBlur={() => save(note)}
              className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 py-2" />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {SIDES.map((s) => <Button key={s} variant="outline" disabled={moments.length >= 40} onClick={() => mark(s)}>Mark this moment in {s}</Button>)}
            {moments.map((m, k) => (
              <span key={k} className="inline-flex items-center rounded-full border border-line-strong text-sm" data-testid="moment">
                <button type="button" onClick={() => onSeek(m)} className="min-h-11 ps-4 pe-2 hover:underline" aria-label={`Show ${m.side} at ${clock(m.t)}`}>{m.side} {clock(m.t)}</button>
                <button type="button" onClick={() => put({ moments: moments.filter((_, i) => i !== k) })} className="inline-flex size-11 items-center justify-center text-muted hover:text-ink" aria-label={`Remove the mark in ${m.side} at ${clock(m.t)}`}><X className="size-4" aria-hidden /></button>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
