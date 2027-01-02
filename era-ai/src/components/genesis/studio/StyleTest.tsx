"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ConfirmButton } from "./ConfirmButton";
import { StyleTells } from "./StyleTells";
import { engine, fileUrl, readDraft, saveDraft, type NextQuestion, type Style } from "./engine";
import { STYLE_KINDS, usedWhen } from "./styles";
import { Say, useSay } from "./Room";
import { Since } from "./Since";

type Side = "left" | "right";

function Pair({ id, q, onPick, busy }: { id: string; q: { id: string; prompt: string; listen: boolean }; onPick: (c: string) => void; busy: boolean }) {
  const L = useSay();
  const [heard, setHeard] = useState<Side | null>(null);
  const [there, setThere] = useState<Side[]>([]); // nobody can choose between two empty pictures
  const arrived = (side: Side) => setThere((all) => (all.includes(side) ? all : [...all, side]));
  const both = there.length === 2;
  const clips = { left: useRef<HTMLVideoElement>(null), right: useRef<HTMLVideoElement>(null) };
  function hear(side: Side) {
    const other = side === "left" ? "right" : "left";
    const on = heard === side ? null : side;
    setHeard(on);
    if (clips[other].current) clips[other].current.muted = true;
    const v = clips[side].current;
    if (!v) return;
    v.muted = on === null;
    if (on) v.currentTime = 0;
    void v.play().catch(() => {});
  }
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6">
      {(["left", "right"] as const).map((side) => (
        <div key={side}>
          <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[var(--screen)]">
            <video
              ref={clips[side]} src={fileUrl(`styles/${id}/clips/${q.id}/${side}`)} muted loop autoPlay playsInline preload="auto"
              onLoadedData={() => arrived(side)} onError={() => arrived(side)}
              aria-label={side === "left" ? L("First version") : L("Second version")} className="mx-auto aspect-[9/16] max-h-[max(16rem,calc(100dvh-26rem))] w-full object-contain" data-testid={`clip-${side}`}
            />
            {there.includes(side) ? null : <span role="status" aria-label={L("The example is loading")} className="absolute inset-0 flex items-center justify-center"><Loader2 aria-hidden className="size-6 animate-spin text-[var(--screen-ink)] motion-reduce:animate-none" /></span>}
            <button
              type="button" onClick={() => hear(side)} aria-pressed={heard === side}
              className={cn("absolute bottom-3 end-3 flex h-10 items-center gap-2 rounded-full px-3 text-sm", heard === side ? "bg-accent text-on-accent" : "bg-stage-raised text-stage-ink")}
            >
              {heard === side ? <Volume2 aria-hidden className="size-4" /> : <VolumeX aria-hidden className="size-4" />}
              {q.listen || heard === side ? (heard === side ? L("Playing") : L("Listen")) : <span className="sr-only">{L("Listen")}</span>}
            </button>
          </div>
          <Button size="lg" variant="ink" className="mt-3 w-full px-3" disabled={busy || !both} onClick={() => onPick(side)}>{L("This one")}</Button>
        </div>
      ))}
    </div>
  );
}

function Taste({ style, onChange, busy }: { style: Style; onChange: (dim: string, v: number) => void; busy: boolean }) {
  const L = useSay();
  return (
    <ul className="divide-y divide-line border-y border-line" data-testid="taste">
      {style.lines.map((l) => (
        <li key={l.dim} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[1fr_16rem] sm:items-center">
          <span>
            <span className={cn("text-sm font-medium", (!l.says || l.says === "No strong preference") && "text-muted")}>{L(l.says ?? "Not asked yet")}</span>
            <span className="block text-xs text-muted">{l.sure === "clear" ? L("Clear from your answers") : l.sure === "a first idea" ? L("A first idea, not sure yet") : l.sure === "set by you" ? (l.from === "edit" ? L("From your saved edit") : L("Set by you")) : L("Era decides per video")}</span>
          </span>
          <label className="flex items-center gap-2 text-xs text-muted">
            <span className="sr-only">{L("{0} or {1}", L(l.minus), L(l.plus))}</span>
            <input
              type="range" min={-100} max={100} step={10} defaultValue={Math.round(l.value * 100)} key={`${l.dim}:${l.value}`} disabled={busy}
              aria-valuetext={L(l.says ?? "Not set")} title={`${L(l.minus)} / ${L(l.plus)}`} className="w-full accent-[var(--accent)]"
              onPointerUp={(e) => onChange(l.dim, Number(e.currentTarget.value) / 100)} onKeyUp={(e) => onChange(l.dim, Number(e.currentTarget.value) / 100)}
            />
          </label>
          <span className="hidden justify-between text-[0.6875rem] text-muted sm:col-start-2 sm:flex"><span>{L(l.minus)}</span><span className="text-end">{L(l.plus)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** One style: the blind test while it is being taken, then what it found, for its owner to read, change or remove. */
export function StyleTest({ id }: { id: string }) {
  const L = useSay();
  const router = useRouter();
  const back = useSearchParams().get("back");
  const [next, setNext] = useState<NextQuestion | null>(null);
  const [style, setStyle] = useState<Style | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null); // the page of the copy opens in the place of this one

  const load = useCallback(async () => {
    const [n, s] = await Promise.all([engine<NextQuestion>(`styles/${id}/next`), engine<Style>(`styles/${id}`)]);
    if (n.ok) setNext(n.data);
    if (s.ok) setStyle(s.data);
    setError(!s.ok ? (s.status === 404 ? "This style was not found. It may have been deleted." : s.error) : null);
  }, [id]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);
  const waiting = next?.state === "waiting";
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void load(), 1500);
    return () => clearInterval(t);
  }, [waiting, load]);

  async function send(path: string, body: unknown, method: "POST" | "PATCH" = "POST") {
    setBusy(true);
    const r = await engine<NextQuestion & Style>(path, method, body);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setError(null);
    if ("lines" in r.data) setStyle(r.data);
    else setNext(r.data);
    if (r.data.state === "finished") {
      window.scrollTo({ top: 0 });
      const d = readDraft();
      if (d) saveDraft({ ...d, style: id });
    }
    if (r.data.state === "finished" || "lines" in r.data) void load();
  }
  const pick = (choice: string) => next?.question && !busy && void send(`styles/${id}/answer`, { question: next.question.id, choice });

  async function duplicate() {
    setBusy(true);
    const r = await engine<Style>(`styles/${id}/copy`, "POST", {});
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCopied(r.data.name);
    router.push(`/genesis/style/${r.data.profile_id}`);
  }

  /** The edit being set up keeps its videos and words, and starts from this style. */
  function begin() {
    const d = readDraft();
    const on = style?.enabled && !style.every_film;
    saveDraft({ ...d, files: d?.files ?? [], prompt: d?.prompt ?? "", aspect: d?.aspect ?? "9:16", style: on ? id : (d?.style ?? "auto") });
    router.push("/genesis/new");
  }

  async function remove() {
    const r = await engine(`styles/${id}`, "DELETE");
    if (r.ok) router.push("/genesis/style");
    else setError(r.error);
  }

  if (!next || !style) return error ? <p role="alert" className="mt-10 text-muted">{L(error)}</p> : <div className="skeleton mt-10 h-96 rounded-xl" role="status" aria-label={L("Loading")} />;

  const kept = Boolean(style.from_edit || style.every_film); // a look that was asked for, not found by the test
  const counted = next.answered + (next.state === "question" ? 1 : 0); // "9 of 8 to 12" says nothing
  const testing = !kept && next.state !== "finished" && (next.state !== "no_clips" || next.answered === 0) && !(style.answers === 0 && style.lines.some((l) => l.says));
  if (testing)
    return (
      <section aria-live="polite" className="mx-auto max-w-3xl" data-testid="style-test" data-state={next.state}>
        <div className="flex items-center gap-4">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface"><div className="h-full bg-accent" style={{ width: `${(100 * next.answered) / next.max}%` }} /></div>
          <p className="font-mono text-xs text-muted">{counted < next.min ? L("{0} of {1} to {2}", counted, next.min, next.max) : L("Question {0}, at most {1}", counted, next.max)}</p>
        </div>
        {next.state === "question" && next.question ? (
          <>
            <h1 className="t-h2 mt-8 text-center">{L(next.question.prompt)}</h1>
            <Pair key={next.question.id} id={id} q={next.question} onPick={pick} busy={busy} />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="outline" disabled={busy} onClick={() => pick("both")}>{L("Both")}</Button>
              <Button variant="outline" disabled={busy} onClick={() => pick("neither")}>{L("Neither")}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => pick("skip")}>{L("Skip")}</Button>
              {next.answered ? <Button variant="ghost" disabled={busy} onClick={() => void send(`styles/${id}/back`, {})}>{L("Back")}</Button> : null}
            </div>
          </>
        ) : next.state === "waiting" ? (
          <div className="py-20 text-center" role="status">
            <h1 className="t-h2">{L("Making your examples")}</h1>
            <p className="mt-4 text-muted">
              {next.clips.status === "preparing" ? L("Finding a good moment in your video.") : L("{0} of {1} pairs drawn. The next question opens as soon as its pair is ready.", next.clips.ready.length, next.clips.total)}
            </p>
            {next.clips.ready.length ? null : <p className="mt-2 text-sm text-muted">{L("The first pair usually takes one to two minutes.")} <Since at={next.clips.since} /></p>}
          </div>
        ) : (
          <div className="py-20 text-center">
            <h1 className="t-h2">{L("The examples could not be made")}</h1>
            <p className="mx-auto mt-4 max-w-prose text-muted">{L("This video did not work for the test. Delete this style and start again with a video in which someone speaks for at least a few seconds.")}</p>
            <div className="mt-6 flex justify-center"><Button variant="outline" onClick={() => void remove()}>{L("Start again")}</Button></div>
          </div>
        )}
        {/* a test nobody wants to finish, or one started over, is a style too: it stands in the list until it is deleted */}
        {next.state === "no_clips" ? null : (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 text-sm text-muted">
            <span>{L("Do not want this style any more?")}</span>
            <ConfirmButton ask={L("Delete this style")} disabled={busy} onConfirm={() => void remove()}>{L("Delete")}</ConfirmButton>
          </div>
        )}
        {error ? <p role="alert" className="field-error text-center">{L(error)}</p> : null}
      </section>
    );

  const scales = <Taste style={style} busy={busy} onChange={(dim, v) => void send(`styles/${id}`, { values: { [dim]: v } }, "PATCH")} />;
  return (
    <section data-testid="style-result" data-kept={kept || undefined}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className={style.every_film ? "t-h2" : "sr-only"}>{style.every_film ? L("In every edit") : style.name}</h1>
          {style.every_film ? null : (
            <input
              aria-label={L("Name of this style")} dir="auto" value={name ?? style.name} maxLength={60} onChange={(e) => setName(e.target.value)}
              onBlur={() => name !== null && name.trim() && name !== style.name && void send(`styles/${id}`, { name }, "PATCH")}
              className="t-h2 -ms-2 w-full rounded-md border border-transparent bg-transparent px-2 text-left hover:border-line focus:border-line-strong rtl:text-right"
            />
          )}
          <p className="mt-2 text-sm text-muted">
            {style.every_film ? L("What you asked for with words like “always” or “from now on”. It counts for new edits, whatever style they start from.")
              : style.answers ? L("From {0} answers", style.answers) : style.kept_from ? <Say k="Kept from {0}" v={[<Link key="e" href={`/genesis/${style.kept_from.project_id}`} className="underline underline-offset-4 hover:text-ink">{L("this edit")}</Link>]} /> : L("Saved from an edit or set by hand")}
            {style.test_account ? L(". Answered by an automated test, not by a person") : ""}
            {style.enabled || style.for_new_films !== undefined ? "" : L(". Switched off: edits do not use it")}
          </p>
        </div>
        <Button size="lg" arrow onClick={begin}>{back === "new" ? L("Back to my edit") : style.enabled && !style.every_film ? L("Start an edit in this style") : L("Start an edit")}</Button>
      </div>

      {style.for_new_films !== undefined && !style.every_film ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="used-when">
          <p className={style.for_new_films ? "text-accent-ink" : undefined}>{L(usedWhen(style))}.</p>
          {style.for_new_films || !(kept || style.finished || style.answers) ? null : <Button variant="outline" disabled={busy} onClick={() => void send(`styles/${id}/main`, {})}>{L("Use it for new edits")}</Button>}
        </div>
      ) : null}
      {copied ? <p role="status" className="mt-4 text-sm text-muted"><Say k="Copied as {0}." v={[<bdi key="c">{copied}</bdi>]} /></p> : null}

      {style.suggestions.map((s) => (
        <div key={s.id} className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-accent p-5">
          <p><strong className="font-medium">{L(s.says)}?</strong> <span className="text-muted">{L("You asked for this in {0} edits. Always start that way?", s.edits)}</span></p>
          <span className="flex gap-2">
            <Button onClick={() => void send(`styles/${id}/suggestion`, { id: s.id, yes: true })}>{L("Yes, always")}</Button>
            <Button variant="ghost" onClick={() => void send(`styles/${id}/suggestion`, { id: s.id, yes: false })}>{L("No")}</Button>
          </span>
        </div>
      ))}

      {style.tells?.length || kept || style.can_go_back ? (
        <section aria-labelledby="does" className="mt-8 max-w-2xl">
          <h2 id="does" className="t-h3 mb-3">{style.every_film ? L("What it does") : L("What this style does")}</h2>
          {style.tells?.length ? null : <p className="border-y border-line py-3 text-muted">{style.every_film ? L("Nothing at the moment.") : kept ? L("Nothing yet. Keep the look of a finished edit under this name, or set it below.") : L("Nothing beyond your answers below.")}</p>}
          <StyleTells style={style} onChange={(s) => setStyle(s)} />
        </section>
      ) : null}

      {style.every_film ? null : kept ? (
        <details className="mt-8">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted hover:text-ink">{L("Fine tuning")}</summary>
          <p className="mb-4 max-w-prose text-sm text-muted">{L("Moving one of these replaces the exact look above for that part.")}</p>
          {scales}
        </details>
      ) : <div className="mt-8">{scales}</div>}

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {style.every_film ? null : (
          <label className="me-2 text-sm">
            <span className="me-2 text-muted">{L("Use it for")}</span>
            <select value={style.context} disabled={busy} onChange={(e) => void send(`styles/${id}`, { context: e.target.value }, "PATCH")} className="h-11 rounded-full border border-line-strong bg-transparent px-4 text-base sm:text-sm" data-testid="kind">
              {STYLE_KINDS.map((k) => <option key={k.id} value={k.id}>{L(k.label)}</option>)}
            </select>
          </label>
        )}
        {style.for_new_films === undefined || style.every_film ? null : <Button variant="outline" disabled={busy} onClick={() => void duplicate()}>{L("Duplicate")}</Button>}
        <Button variant="outline" disabled={busy} onClick={() => void send(`styles/${id}`, { enabled: !style.enabled }, "PATCH")}>{style.enabled ? L("Switch off") : L("Switch on")}</Button>
        {kept ? null : <ConfirmButton ask={L("Forget all answers")} disabled={busy} onConfirm={() => void send(`styles/${id}/reset`, {})}>{L("Start over")}</ConfirmButton>}
        <ConfirmButton ask={style.every_film ? L("Forget all of it") : L("Delete this style")} disabled={busy} onConfirm={() => void remove()}>{L("Delete")}</ConfirmButton>
      </div>
      {error ? <p role="alert" className="field-error">{L(error)}</p> : null}
    </section>
  );
}
