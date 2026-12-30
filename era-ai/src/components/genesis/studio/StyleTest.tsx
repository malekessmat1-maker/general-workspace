"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ConfirmButton } from "./ConfirmButton";
import { StyleTells } from "./StyleTells";
import { engine, fileUrl, readDraft, saveDraft, type NextQuestion, type Style } from "./engine";
import { STYLE_KINDS, usedWhen } from "./styles";

type Side = "left" | "right";

function Pair({ id, q, onPick, busy }: { id: string; q: { id: string; prompt: string; listen: boolean }; onPick: (c: string) => void; busy: boolean }) {
  const [heard, setHeard] = useState<Side | null>(null);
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
              aria-label={side === "left" ? "First version" : "Second version"} className="mx-auto aspect-[9/16] max-h-[max(16rem,calc(100dvh-26rem))] w-full object-contain" data-testid={`clip-${side}`}
            />
            <button
              type="button" onClick={() => hear(side)} aria-pressed={heard === side}
              className={cn("absolute bottom-3 end-3 flex h-10 items-center gap-2 rounded-full px-3 text-sm", heard === side ? "bg-accent text-on-accent" : "bg-stage-raised text-stage-ink")}
            >
              {heard === side ? <Volume2 aria-hidden className="size-4" /> : <VolumeX aria-hidden className="size-4" />}
              {q.listen || heard === side ? (heard === side ? "Playing" : "Listen") : <span className="sr-only">Listen</span>}
            </button>
          </div>
          <Button size="lg" variant="ink" className="mt-3 w-full px-3" disabled={busy} onClick={() => onPick(side)}>This one</Button>
        </div>
      ))}
    </div>
  );
}

function Taste({ style, onChange, busy }: { style: Style; onChange: (dim: string, v: number) => void; busy: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line" data-testid="taste">
      {style.lines.map((l) => (
        <li key={l.dim} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[1fr_16rem] sm:items-center">
          <span>
            <span className={cn("text-sm font-medium", (!l.says || l.says === "No strong preference") && "text-muted")}>{l.says ?? "Not asked yet"}</span>
            <span className="block text-xs text-muted">{l.sure === "clear" ? "Clear from your answers" : l.sure === "a first idea" ? "A first idea, not sure yet" : l.sure === "set by you" ? (l.from === "edit" ? "From your saved edit" : "Set by you") : "Era decides per video"}</span>
          </span>
          <label className="flex items-center gap-2 text-xs text-muted">
            <span className="sr-only">{l.minus} or {l.plus}</span>
            <input
              type="range" min={-100} max={100} step={10} defaultValue={Math.round(l.value * 100)} key={`${l.dim}:${l.value}`} disabled={busy}
              aria-valuetext={l.says ?? "Not set"} title={`${l.minus} / ${l.plus}`} className="w-full accent-[var(--accent)]"
              onPointerUp={(e) => onChange(l.dim, Number(e.currentTarget.value) / 100)} onKeyUp={(e) => onChange(l.dim, Number(e.currentTarget.value) / 100)}
            />
          </label>
          <span className="hidden justify-between text-[0.6875rem] text-muted sm:col-start-2 sm:flex"><span>{l.minus}</span><span className="text-end">{l.plus}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** One style: the blind test while it is being taken, then what it found, for its owner to read, change or remove. */
export function StyleTest({ id }: { id: string }) {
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

  if (!next || !style) return error ? <p role="alert" className="mt-10 text-muted">{error}</p> : <div className="skeleton mt-10 h-96 rounded-xl" role="status" aria-label="Loading" />;

  const kept = Boolean(style.from_edit || style.every_film); // a look that was asked for, not found by the test
  const testing = !kept && next.state !== "finished" && (next.state !== "no_clips" || next.answered === 0) && !(style.answers === 0 && style.lines.some((l) => l.says));
  if (testing)
    return (
      <section aria-live="polite" className="mx-auto max-w-3xl" data-testid="style-test" data-state={next.state}>
        <div className="flex items-center gap-4">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface"><div className="h-full bg-accent" style={{ width: `${(100 * next.answered) / next.max}%` }} /></div>
          <p className="font-mono text-xs text-muted">{next.answered + (next.state === "question" ? 1 : 0)} of {next.min} to {next.max}</p>
        </div>
        {next.state === "question" && next.question ? (
          <>
            <h1 className="t-h2 mt-8 text-center">{next.question.prompt}</h1>
            <Pair key={next.question.id} id={id} q={next.question} onPick={pick} busy={busy} />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="outline" disabled={busy} onClick={() => pick("both")}>Both</Button>
              <Button variant="outline" disabled={busy} onClick={() => pick("neither")}>Neither</Button>
              <Button variant="ghost" disabled={busy} onClick={() => pick("skip")}>Skip</Button>
              {next.answered ? <Button variant="ghost" disabled={busy} onClick={() => void send(`styles/${id}/back`, {})}>Back</Button> : null}
            </div>
          </>
        ) : next.state === "waiting" ? (
          <div className="py-20 text-center" role="status">
            <h1 className="t-h2">Making your examples</h1>
            <p className="mt-4 text-muted">
              {next.clips.status === "preparing" ? "Finding a good moment in your video." : `${next.clips.ready.length} of ${next.clips.total} pairs drawn. The next question opens as soon as its pair is ready.`}
            </p>
          </div>
        ) : (
          <div className="py-20 text-center">
            <h1 className="t-h2">The examples could not be made</h1>
            <p className="mx-auto mt-4 max-w-prose text-muted">This video did not work for the test. Delete this style and start again with a video in which someone speaks for at least a few seconds.</p>
            <div className="mt-6 flex justify-center"><Button variant="outline" onClick={() => void remove()}>Start again</Button></div>
          </div>
        )}
        {/* a test nobody wants to finish, or one started over, is a style too: it stands in the list until it is deleted */}
        {next.state === "no_clips" ? null : (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 text-sm text-muted">
            <span>Do not want this style any more?</span>
            <ConfirmButton ask="Delete this style" disabled={busy} onConfirm={() => void remove()}>Delete</ConfirmButton>
          </div>
        )}
        {error ? <p role="alert" className="field-error text-center">{error}</p> : null}
      </section>
    );

  const scales = <Taste style={style} busy={busy} onChange={(dim, v) => void send(`styles/${id}`, { values: { [dim]: v } }, "PATCH")} />;
  return (
    <section data-testid="style-result" data-kept={kept || undefined}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className={style.every_film ? "t-h2" : "sr-only"}>{style.every_film ? "In every edit" : style.name}</h1>
          {style.every_film ? null : (
            <input
              aria-label="Name of this style" dir="auto" value={name ?? style.name} maxLength={60} onChange={(e) => setName(e.target.value)}
              onBlur={() => name !== null && name.trim() && name !== style.name && void send(`styles/${id}`, { name }, "PATCH")}
              className="t-h2 -ms-2 w-full rounded-md border border-transparent bg-transparent px-2 text-left hover:border-line focus:border-line-strong rtl:text-right"
            />
          )}
          <p className="mt-2 text-sm text-muted">
            {style.every_film ? "What you asked for with words like “always” or “from now on”. It counts for new edits, whatever style they start from."
              : style.answers ? `From ${style.answers} answers` : style.kept_from ? <>Kept from <Link href={`/genesis/${style.kept_from.project_id}`} className="underline underline-offset-4 hover:text-ink">this edit</Link></> : "Saved from an edit or set by hand"}
            {style.test_account ? ". Answered by an automated test, not by a person" : ""}
            {style.enabled || style.for_new_films !== undefined ? "" : ". Switched off: edits do not use it"}
          </p>
        </div>
        <Button size="lg" arrow onClick={begin}>{back === "new" ? "Back to my edit" : style.enabled && !style.every_film ? "Start an edit in this style" : "Start an edit"}</Button>
      </div>

      {style.for_new_films !== undefined && !style.every_film ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="used-when">
          <p className={style.for_new_films ? "text-accent-ink" : undefined}>{usedWhen(style)}.</p>
          {style.for_new_films || !(kept || style.finished || style.answers) ? null : <Button variant="outline" disabled={busy} onClick={() => void send(`styles/${id}/main`, {})}>Use it for new edits</Button>}
        </div>
      ) : null}
      {copied ? <p role="status" className="mt-4 text-sm text-muted">Copied as <bdi>{copied}</bdi>.</p> : null}

      {style.suggestions.map((s) => (
        <div key={s.id} className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-accent p-5">
          <p><strong className="font-medium">{s.says}?</strong> <span className="text-muted">You asked for this in {s.edits} edits. Always start that way?</span></p>
          <span className="flex gap-2">
            <Button onClick={() => void send(`styles/${id}/suggestion`, { id: s.id, yes: true })}>Yes, always</Button>
            <Button variant="ghost" onClick={() => void send(`styles/${id}/suggestion`, { id: s.id, yes: false })}>No</Button>
          </span>
        </div>
      ))}

      {style.tells?.length || kept || style.can_go_back ? (
        <section aria-labelledby="does" className="mt-8 max-w-2xl">
          <h2 id="does" className="t-h3 mb-3">{style.every_film ? "What it does" : "What this style does"}</h2>
          {style.tells?.length ? null : <p className="border-y border-line py-3 text-muted">{style.every_film ? "Nothing at the moment." : kept ? "Nothing yet. Keep the look of a finished edit under this name, or set it below." : "Nothing beyond your answers below."}</p>}
          <StyleTells style={style} onChange={(s) => setStyle(s)} />
        </section>
      ) : null}

      {style.every_film ? null : kept ? (
        <details className="mt-8">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted hover:text-ink">Fine tuning</summary>
          <p className="mb-4 max-w-prose text-sm text-muted">Moving one of these replaces the exact look above for that part.</p>
          {scales}
        </details>
      ) : <div className="mt-8">{scales}</div>}

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {style.every_film ? null : (
          <label className="me-2 text-sm">
            <span className="me-2 text-muted">Use it for</span>
            <select value={style.context} disabled={busy} onChange={(e) => void send(`styles/${id}`, { context: e.target.value }, "PATCH")} className="h-11 rounded-full border border-line-strong bg-transparent px-4 text-base sm:text-sm" data-testid="kind">
              {STYLE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </label>
        )}
        {style.for_new_films === undefined || style.every_film ? null : <Button variant="outline" disabled={busy} onClick={() => void duplicate()}>Duplicate</Button>}
        <Button variant="outline" disabled={busy} onClick={() => void send(`styles/${id}`, { enabled: !style.enabled }, "PATCH")}>{style.enabled ? "Switch off" : "Switch on"}</Button>
        {kept ? null : <ConfirmButton ask="Forget all answers" disabled={busy} onConfirm={() => void send(`styles/${id}/reset`, {})}>Start over</ConfirmButton>}
        <ConfirmButton ask={style.every_film ? "Forget all of it" : "Delete this style"} disabled={busy} onConfirm={() => void remove()}>Delete</ConfirmButton>
      </div>
      {error ? <p role="alert" className="field-error">{error}</p> : null}
    </section>
  );
}
