"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Check, Download, Loader2, Redo2, Undo2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { AnglesPanel } from "./AnglesPanel";
import { ConsentCard, CostCard } from "./ChatAsks";
import { costAsked, toAsk, typedRequest, type Consent, type CostAsked } from "./chat";
import { FilmsOfOne } from "./FilmsOfOne";
import { CheckedLine } from "./CheckedLine";
import { WhyLine } from "./WhyLine";
import { ConfirmButton } from "./ConfirmButton";
import { CreditLine } from "./CreditLine";
import { NamesPanel } from "./NamesPanel";
import { TimelineView } from "./TimelineView";
import { ToPhone } from "./ToPhone";
import { VoicePanel } from "./VoicePanel";
import { playing } from "./playing";
import { busy as isBusy, clock, engine, fileUrl, mediaUrl, saveDraft, WORKING, type Answer, type Problem, type Project, type ProjectView, type Style, type Timeline, type Turn, type Version } from "./engine";
import { ideas } from "./ideas";
import { isArabic, sentence } from "./language";
import { secondsLeft, stillness } from "./left";
import { inOrder, oneAtATime } from "./order";
import { Say, useSay, useTongue } from "./Room";

const STEPS = [
  ["listening", "Listening to what is said"], ["watching", "Finding faces and cuts in your footage"], ["planning", "Choosing the story and the look"],
  ["drawing", "Drawing the video"], ["sound", "Mixing the sound"], ["checking", "Checking the result frame by frame"],
] as const;
const KIND: Record<string, string> = { run: "Making your edit", revise: "Changing your edit", export: "Exporting in full quality" };

function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

/** The step being worked on and what is counted of it. No guessed percentage: frames drawn of frames to draw. */
function Working({ view, onCancel, stopping }: { view: ProjectView; onCancel: () => void; stopping: boolean }) {
  const L = useSay();
  const p = view.progress;
  const now = useNow(true);
  const run = view.job?.kind === "run";
  const here = STEPS.findIndex(([k]) => k === (p?.step === "repairing" ? "checking" : p?.step));
  const waiting = view.job?.status === "queued";
  const left = waiting ? null : secondsLeft(p, now);
  const still = stillness(view, now);
  const share = p?.total ? Math.min(1, (p.done ?? 0) / p.total) : null;
  return (
    <div className="rounded-[var(--radius-lg)] border border-line p-5" data-testid="working" data-step={waiting ? "queued" : (p?.step ?? "")}>
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 font-medium" role="status">
          <Loader2 aria-hidden className="size-4 animate-spin text-accent-ink motion-reduce:animate-none" />
          {waiting ? (view.ahead ? (view.ahead === 1 ? L("Waiting: 1 job before yours") : L("Waiting: {0} jobs before yours", view.ahead)) : L("Starting")) : view.job?.angle ? L("Making this film") : L(KIND[view.job?.kind ?? "run"])}
        </p>
        {waiting && view.ahead && view.job?.queued_at ? <span className="ms-auto font-mono text-xs leading-6 text-muted" data-testid="waited">{clock(Math.max(0, now - view.job.queued_at))}</span> : null}
        <Button variant="ghost" className="-me-3 -mt-2 text-muted" onClick={onCancel} disabled={stopping}>{stopping ? L("Stopping") : L("Stop")}</Button>
      </div>
      {run ? (
        <ol className="mt-4 flex flex-col gap-2 text-sm">
          {STEPS.map(([k, label], n) => (
            <li key={k} className={cn("flex items-center gap-2", n > here ? "text-muted" : "")}>
              <span className="flex size-4 items-center justify-center">{n < here ? <Check aria-hidden className="size-4 text-success" /> : <span className={cn("size-1.5 rounded-full", n === here ? "bg-accent" : "bg-line-strong")} />}</span>
              <span className="flex-1">{n === here && p?.step === "repairing" ? L("Fixing what the check found") : L(label)}{n < here ? <span className="sr-only">{L(" (done)")}</span> : null}</span>
              {n === here && p ? <span className="font-mono text-xs text-muted">{p.total ? L("{0} of {1} frames", p.done ?? 0, p.total) : clock(now - p.since)}</span> : null}
            </li>
          ))}
        </ol>
      ) : p ? (
        <p className="mt-2 flex justify-between text-sm text-muted"><span>{L(p.label)}</span><span className="font-mono text-xs">{p.total ? L("{0} of {1} frames", p.done ?? 0, p.total) : clock(now - p.since)}</span></p>
      ) : null}
      {share !== null ? (
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={L("Frames drawn")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
          <div className="h-full bg-accent" style={{ width: `${share * 100}%` }} />
        </div>
      ) : null}
      {left !== null ? <p className="mt-2 text-xs text-muted" data-testid="time-left">{L("About {0} left for drawing, at the speed measured now", left < 60 ? L("{0} s", left) : clock(left))}</p> : null}
      {still ? <p className="mt-3 text-sm text-muted" data-testid="still">{L(still)}</p> : null}
    </div>
  );
}


function Said({ t, seek }: { t: Turn; seek?: (s: number) => void }) {
  const L = useSay();
  const ar = isArabic(t.request);
  if (t.outcome === "undone") return <li className="text-center text-xs text-muted">{sentence(t.done[0] ?? "")}</li>;
  return (
    <li className="flex flex-col gap-2">
      <p dir="auto" className="ms-auto max-w-[85%] rounded-2xl bg-surface px-4 py-2.5 text-sm">{t.request}</p>
      <div className="max-w-[92%] text-sm">
        {t.told ? <p dir="auto" data-testid="told">{t.told}</p> : t.done.map((d) => <p key={d}>{sentence(d)}</p>)}
        {(t.answer ?? []).map((a) => <p key={a} dir="auto" data-testid="answer" className="whitespace-pre-line">{sentence(a)}</p>)}
        {t.style?.profile_id ? <p dir="auto"><Link href={`/genesis/style/${t.style.profile_id}`} className="underline underline-offset-4">{ar ? "شوف الستايل" : L("See the style")} <bdi>{t.style.name}</bdi></Link></p> : null}
        {t.refused.map((d) => <p key={d} dir="auto" className="text-ink-2">{sentence(d)}</p>)}
        {(t.look_at ?? []).map((l) => (
          <p key={`${l.code}${l.t}`} data-testid="look-at" dir={ar ? "rtl" : undefined} className="mt-1 text-ink-2">
            {ar ? "بص عند" : L("Have a look at")} <button type="button" className="underline underline-offset-2" disabled={!seek} onClick={() => seek?.(l.t)}>{clock(l.t)}</button>: {l.text}. {ar ? "لو عايزها تتغير قولي." : L("Tell me if you want it changed.")}
          </p>
        ))}
        {t.outcome !== "changed" ? null : t.told && ar ? ( // the exact record is kept in English
          t.stayed ? <p dir="rtl" data-testid="stayed" className="mt-1 text-xs text-muted">{sentence(t.stayed)}</p> : null
        ) : t.told ? (
          <details className="mt-1 text-xs text-muted" data-testid="exactly">
            <summary className="cursor-pointer" dir="auto">{t.stayed || L("What changed exactly")}</summary>
            <p className="mt-1">{t.done.map(sentence).join(" ")}</p>
            {t.kept.length ? <p className="mt-1">{L("Same as before: {0}.", t.kept.join(", "))}</p> : null}
          </details>
        ) : t.kept.length ? (
          <details className="mt-1 text-xs text-muted">
            <summary className="cursor-pointer">{L("Checked: everything else is unchanged")}</summary>
            <p className="mt-1">{L("Same as before: {0}.", t.kept.join(", "))}</p>
          </details>
        ) : null}
      </div>
    </li>
  );
}

function StyleNote({ view }: { view: ProjectView }) {
  const L = useSay();
  const s = view.project.brief.style;
  if (!s) return null;
  const own = Object.values(s.use).filter((u) => u.from === "style").map((u) => u.why);
  if (!s.profile_id) return <p className="text-sm text-muted">{L("What you asked for in every film was done here too")}{own.length ? `: ${own.join(", ")}` : ""}.</p>;
  const words = Object.values(s.use).filter((u) => u.from === "words").length;
  return (
    <details className="text-sm text-muted">
      <summary className="cursor-pointer"><Say k="Edited in your style: {0}" v={[<Link key="s" href={`/genesis/style/${s.profile_id}`} className="underline underline-offset-4 hover:text-ink">{s.name}</Link>]} /></summary>
      <p className="mt-2">{own.length ? `${own.join(". ")}.` : L("Your words decided everything this time.")}{words ? L(" What you wrote came first.") : ""}</p>
    </details>
  );
}

/** A first edit that did not become a film. When too little is said in the recording, trying again would not help: another video would. */
function Stopped({ project: p, problem, idle, onRun }: { project: Project; problem: Problem | null; idle: boolean; onRun: (instruction?: string) => void }) {
  const L = useSay();
  const router = useRouter();
  const mine = p.state === "cancelled";
  const speech = mine ? undefined : problem?.kind;
  const ar = /[\u0600-\u06ff]/.test(problem?.title ?? "");
  return (
    <div className="rounded-[var(--radius-lg)] border border-line p-5" data-testid="problem" data-kind={speech}>
      <p className="font-medium" dir="auto">{mine ? L("You stopped this edit") : (problem?.title ?? L("This edit did not finish"))}</p>
      <p className="mt-1 text-sm text-muted" dir="auto">{mine ? L("Finished steps are saved. Continue whenever you like.") : (problem?.todo ?? L("Finished steps are saved."))}</p>
      <div className="mt-4 flex flex-wrap gap-2" dir={speech && ar ? "rtl" : undefined}>
        {speech ? (
          <Button
            disabled={!idle}
            onClick={() => {
              saveDraft({ files: [], prompt: p.instruction, aspect: p.aspect_ratio, pressed: p.aspect_chosen, style: p.dna_profile_id ?? "auto" });
              router.push("/genesis/new");
            }}
          >
            {ar ? "اختار فيديو تاني" : L("Choose another video")}
          </Button>
        ) : (
          <Button disabled={!idle} onClick={() => onRun()}>{mine ? L("Continue") : L("Try again")}</Button>
        )}
        {speech === "little_speech" ? (
          <Button variant="outline" disabled={!idle} onClick={() => onRun(ar ? "ضيف كابشن بس" : "Just add captions")}>{ar ? "سيبه كله وحط كابشن" : L("Keep it whole, add captions")}</Button>
        ) : null}
      </div>
    </div>
  );
}

/** A change that was sent while a film is being made. */
const notYet = (request: string) => /[\u0600-\u06ff]/.test(request) ? "ده تعديل، والفيديو لسه مش جاهز. كلامك محفوظ في الخانة: ابعته لما الفيديو يخلص." : "That is a change, and there is no finished film to change yet. Your words are still in the box: send them when it is ready.";

/** One edit: watch it, change it by asking, go back, export, download. */
export function EditRoom({ id }: { id: string }) {
  const L = useSay();
  const tongue = useTongue();
  const router = useRouter();
  const [view, setView] = useState<ProjectView | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [timeline, setTimeline] = useState<{ of: number; data: Timeline } | null>(null);
  const [watching, setWatching] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [reply, setReply] = useState<{ to: string; text: string } | null>(null); // an answer that is not kept: it goes with the next request
  const [consent, setConsent] = useState<Consent | null>(null); // null: no outside model reads here, and nothing is asked
  const [waiting, setWaiting] = useState<string | null>(null); // a message that waits for the answer whether an outside model may read it
  const [cost, setCost] = useState<{ request: string; asked: CostAsked } | null>(null); // a change that waits for a yes
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: string; said: string } | null>(null);
  const [lost, setLost] = useState(false);
  const [gone, setGone] = useState(false);
  const [at, setAt] = useState(0);
  const [angles, setAngles] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const plays = useRef(false);
  const [held, setHeld] = useState<string | null>(null); // a first look somebody is watching: nothing takes its place before a pause
  const seek = (s: number) => {
    if (!player.current) return;
    player.current.currentTime = s;
    void player.current.play().catch(() => {});
  };
  /** Shows a moment without starting the film: for looking around on the timeline. */
  const look = (s: number) => {
    if (player.current) player.current.currentTime = s;
  };
  const end = useRef<HTMLDivElement>(null);

  const [order] = useState(inOrder);
  const load = useCallback(async () => {
    const newest = order();
    const r = await engine<ProjectView>(`projects/${id}`);
    if (!newest()) return null; // a later question was answered first: this one tells how it was
    if (!r.ok) {
      if (r.status === 404) setGone(true);
      else if (r.status === 401) setError(r.error);
      else setLost(true);
      return null;
    }
    setLost(false);
    setView(r.data);
    return r.data;
  }, [id, order]);

  const working = view ? isBusy(view) : false;
  const looking = view?.checked?.state === "looking"; // the film is there, what is found in it comes a little later
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const again = oneAtATime(load);
    const t = setInterval(() => (working || lost || looking || !document.hidden) && again(), working || lost ? 1000 : looking ? 3000 : 15_000);
    const back = () => document.hidden || void load(); // back on this page: what happened meanwhile is shown at once
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [load, working, lost, looking]);

  const here = useRef(false); // a timeline is on the page
  // versions and the timeline only change when the version, the export or the job does
  const hasEdit = !!view && (view.project.version > 1 || versions.length > 0 || ["reviewing", "completed"].includes(view.project.state));
  const stamp = view ? `${view.project.version}:${view.project.state}:${working}` : "";
  useEffect(() => {
    if (!stamp) return;
    let live = true;
    const v = Number(stamp.split(":")[0]);
    // asked again until there is an answer: without the versions the place to write in is not shown, and the timeline is an old one
    const until = <T,>(path: string, keep: (data: T) => void, tries = 0): void => void engine<T>(path).then((r) => {
      if (!live) return;
      if (r.ok) keep(r.data);
      else if (r.status !== 401 && r.status !== 404) again.add(setTimeout(() => until(path, keep, tries + 1), Math.min(30_000, 1500 * 2 ** tries)));
    });
    const again = new Set<ReturnType<typeof setTimeout>>();
    until<Version[]>(`projects/${id}/versions`, setVersions);
    // while a change is made the film from before is on the screen, and its timeline stays with it
    if (hasEdit && !(here.current && stamp.endsWith(":true"))) until<Timeline>(`projects/${id}/timeline`, (data) => {
      here.current = true;
      setTimeline({ of: v, data });
    });
    return () => {
      live = false;
      again.forEach(clearTimeout);
    };
  }, [stamp, hasEdit, id]);

  // while a change is made the page gets shorter: on a phone it goes to the film with what happens to it right below, so the new
  // version is on the screen the moment it is ready
  const making = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (working && window.matchMedia("(max-width: 1023px)").matches) making.current?.scrollIntoView({ block: "end" });
  }, [working]);

  const turns = view?.conversation.length ?? 0;
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [turns, working]);

  async function act(name: string, path: string, body: unknown = {}, method: "POST" | "DELETE" = "POST"): Promise<Answer<{ status?: string; say?: string; turn?: Turn } | null>> {
    setActing(name);
    setError(null);
    setNote(null);
    setReply(null);
    setCost(null); // whoever goes on has not said yes to the last change
    const r = await engine<{ status?: string; say?: string; turn?: Turn } | null>(path, method, method === "POST" ? body : undefined);
    if (!r.ok) setError(r.error);
    else setWatching(null);
    const turn = r.ok && r.data?.status === "answered" ? r.data.turn : undefined;
    if (turn) { // the answer is here already: it is shown at once, however long the next look at the edit takes
      order()();
      setView((v) => v && !v.conversation.some((t) => t.at === turn.at) ? { ...v, conversation: [...v.conversation, turn] } : v);
      setSent(null);
    }
    const asked = r.ok ? costAsked(r.data) : null;
    if (asked) setCost({ request: (body as { request?: string }).request ?? cost?.request ?? "", asked });
    await load();
    setActing(null);
    return r;
  }

  /** Another film of the same recording: it opens from its beginning, not where the last one was watched. */
  async function take(path: string, body?: unknown) {
    player.current?.pause();
    if (!(await act("angle", `projects/${id}/angles/${path}`, body)).ok) return;
    setAt(0);
    setAngles(false);
  }

  /** A change that was picked on the page, sent as the words that ask for it. */
  async function askFor(request: string) {
    if (acting) return false;
    setSent(request);
    const r = await act("ask", `projects/${id}/revise`, { request });
    setSent(null);
    if (!r.ok && working && r.status === 409) setError(notYet(request));
    return r.ok;
  }

  async function ask(e: FormEvent) {
    e.preventDefault();
    const request = text.trim();
    if (!request || acting || waiting) return;
    // the newest answer counts, also one given in the settings or in another window
    setActing("consent");
    const now = await engine<Consent>("chat/consent");
    setActing(null);
    const may = now.ok ? now.data : null;
    setConsent(may);
    if (toAsk(may)) return setWaiting(request);
    await sendTyped(request, may);
  }

  /** Whether Claude may read what is typed here. The message that waited is sent after it is known to be kept. */
  async function sayConsent(answer: "given" | "declined") {
    if (!consent || !waiting || acting) return;
    setActing("consent");
    setError(null);
    const r = await engine<Consent>("chat/consent", "PUT", { answer, version: consent.version });
    if (!r.ok) {
      setError(r.error);
      const now = r.status === 409 ? await engine<Consent>("chat/consent") : null; // other words by now: they are shown instead
      if (now?.ok) setConsent(now.data);
      setActing(null);
      return;
    }
    setConsent(r.data);
    setWaiting(null);
    await sendTyped(waiting, r.data);
  }

  async function sendTyped(request: string, may: Consent | null) {
    const wait = working || !versions.length || !hasEdit; // questions are answered all the time, a change needs a film
    setSent(request);
    setText("");
    const r = await act("ask", `projects/${id}/revise`, typedRequest(request, may));
    if (!r.ok) {
      setText(request);
      if (wait && r.status === 409) setError(notYet(request));
    }
    else if (r.data?.status === "angles") {
      setAngles(true); // "try another angle", typed
      if (r.data.say) setReply({ to: request, text: r.data.say });
    }
    setSent(null);
  }

  async function yesToCost() {
    if (!cost || acting) return;
    setSent(cost.request);
    await act("ask", `projects/${id}/confirm`, { word: cost.asked.word });
    setSent(null);
  }

  /** Names were put right. A film that is still being drawn is corrected by the engine when it is finished; one that is already there, now. */
  async function namesSaved(film: string) {
    const now = await load();
    if (film !== "needs_new_version" || !now || isBusy(now)) return;
    const words = tongue === "ar" || isArabic(now.project.instruction) ? "صحح الأسماء" : "Correct the names";
    setSent(words);
    await act("ask", `projects/${id}/revise`, { request: words });
    setSent(null);
  }

  /** The look of the version on the screen. */
  async function saveStyle(version: number) {
    setActing("style");
    const r = await engine<Style>("styles/from-edit", "POST", { project_id: id, version });
    setActing(null);
    if (r.ok) setNote({ id: r.data.profile_id, said: r.data.said ?? "Saved. New edits can start from it." });
    else setError(r.error);
  }

  if (gone && !view) return <p className="mt-10 text-muted"><Say k="This edit was not found. If you deleted it, it is under Recently deleted on the {0}." v={[<Link key="h" href="/genesis" className="underline underline-offset-4">{L("editor's home")}</Link>]} /></p>;
  if (!view) return error ? <p role="alert" className="mt-10">{L(error)}</p> : lost ? <p role="status" className="mt-10 text-muted">{L("The editor is not answering. Trying again.")}</p> : (
    <>
      <FilmsOfOne id={id} stamp="" working={false} />
      <div className="skeleton mt-6 flex h-[60vh] items-center justify-center rounded-xl" role="status"><p className="text-muted">{L("Loading your edit")}</p></div>
    </>
  );

  const p = view.project;
  const waits = working || !hasEdit || ["failed", "cancelled"].includes(p.state);
  const made = versions.filter((v) => !v.restored_from); // going back is not a new version to the customer
  const current = versions.find((v) => v.current);
  const shown = versions.find((v) => v.version === (watching ?? p.version)) ?? current;
  const ready = p.state === "reviewing" || p.state === "completed";
  // what is picked on the page is sent in the language they write in: an English order in the middle of an Arabic talk is not theirs
  const arabic = tongue === "ar" || isArabic(view.conversation.at(-1)?.request ?? p.instruction ?? "");
  const suggested = ideas(arabic, timeline?.data.layers, view.music_to_add);
  const stoppedShort = p.state === "failed" || p.state === "cancelled";
  // the export file is there before its last check has passed: it is offered only once the engine says it is finished
  const finished = (v?: Version) => (v && (!v.current || p.state === "completed") ? v.export : null) ?? null;
  const first = working ? (view.early ?? null) : null;
  const before = working ? (versions.findLast((v) => v.version < p.version && v.preview)?.preview ?? null) : null;
  const { uri, says } = playing({ version: shown?.version ?? p.version, finished: finished(shown) ?? shown?.preview ?? null, first, before, held });
  const exported = finished(current);
  const idle = !working && !acting;
  const pending = sent;

  return (
    <div data-testid="edit-room" data-state={p.state} data-version={p.version} data-busy={working}>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <h1 className="truncate font-display text-2xl font-semibold tracking-tight" dir="auto">{p.instruction || L("Automatic edit")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={!idle || view.undo_to === null} onClick={() => void act("undo", `projects/${id}/versions/${view.undo_to}/use`)}><Undo2 aria-hidden className="size-4" /> {L("Undo")}</Button>
          <Button variant="outline" disabled={!idle || view.redo_to === null} onClick={() => void act("redo", `projects/${id}/versions/${view.redo_to}/use`)}><Redo2 aria-hidden className="size-4" /> {L("Redo")}</Button>
          {exported ? (
            <>
              <a href={mediaUrl(id, exported, true)} download data-testid="download" className="inline-flex h-11 items-center gap-2.5 rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-on-accent"><Download aria-hidden className="size-4" /> {L("Download")}</a>
              <ToPhone key={exported} src={mediaUrl(id, exported)} name={`era-edit-v${p.version}.mp4`} />
            </>
          ) : (
            <Button disabled={!idle || p.state !== "reviewing"} onClick={() => void act("export", `projects/${id}/approve`)}>{L("Export")}</Button>
          )}
        </div>
      </header>
      <FilmsOfOne id={id} stamp={stamp} working={working} />
      {working ? null : <CreditLine credit={view.credit} wrote={[p.instruction ?? "", ...view.conversation.map((t) => t.request)]} />}

      {lost ? <p role="status" className="mt-4 rounded-md border border-warning px-4 py-2 text-sm">{L("The editor is not answering. Your work is saved; this page keeps trying.")}</p> : null}

      {/* on a phone: the film, then what happens to it and the words for a change, and only then the other angles and the timeline */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:gap-y-0">
        <div className="min-w-0">
          <div className="relative flex justify-center overflow-hidden rounded-[var(--radius-lg)] bg-[var(--screen)]">
            {uri ? (
              <video
                key={uri} ref={player} src={mediaUrl(id, uri)} controls playsInline preload="auto" data-testid="player"
                // a film may come into focus from a blur: before it plays, its sharpest early picture is shown
                poster={ready && shown?.version === p.version ? fileUrl(`projects/${id}/poster?v=${p.version}`) : undefined}
                onLoadedMetadata={(e) => {
                  // a new version opens where the customer was looking, so a change can be compared at the same moment
                  if (at > 0 && at < e.currentTarget.duration - 0.5) e.currentTarget.currentTime = at;
                  if (plays.current) void e.currentTarget.play().catch(() => {});
                }}
                onPlay={() => { plays.current = true; setHeld(uri === first ? uri : null); }}
                onPause={() => { plays.current = false; setHeld(null); }}
                onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} className="h-[min(64vh,44rem)] w-auto max-w-full"
              />
            ) : (
              <div className="flex h-32 w-full items-center justify-center px-6 text-center text-[var(--screen-ink)] opacity-70 lg:h-[min(64vh,44rem)]">
                {working || WORKING.has(p.state) ? L("Your edit plays here when it is ready.") : ready && !versions.length ? L("Loading the film") : L("No preview yet.")}
              </div>
            )}
          </div>
          {says ? <p role="status" data-testid="what-plays" className="mt-3 text-sm text-muted">{L(says)}</p> : null}
          {watching !== null && watching !== p.version ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-muted">{L("You are watching version {0}.", watching)}</span>
              <span className="flex gap-2">
                <Button variant="outline" disabled={!idle} onClick={() => void act("use", `projects/${id}/versions/${watching}/use`)}>{L("Go back to this one")}</Button>
                <Button variant="ghost" onClick={() => setWatching(null)}>{L("Show the newest")}</Button>
              </span>
            </div>
          ) : null}
          {ready && view.checked && (watching === null || watching === p.version) ? (
            <CheckedLine checked={view.checked} last={view.conversation.findLast((t) => t.version_to === view.shows)} seek={seek} />
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {working ? (
            <div ref={making} className="scroll-mb-6">
              <Working view={view} stopping={acting === "cancel"} onCancel={() => void act("cancel", `projects/${id}/cancel`)} />
            </div>
          ) : null}
          {(working && view.job?.kind === "run") || (ready && !working) ? (
            <NamesPanel id={id} step={working ? (view.progress?.step ?? "") : `v${p.version}`} making={working} disabled={acting !== null} onSaved={namesSaved} />
          ) : null}
          {!working && stoppedShort ? (
            <Stopped project={p} problem={view.problem} idle={idle} onRun={(instruction) => void act("run", `projects/${id}/run`, instruction ? { instruction } : {})} />
          ) : !working && view.job?.status === "failed" && view.problem ? (
            <div className="rounded-[var(--radius-lg)] border border-line p-5" data-testid="problem">
              <p className="font-medium">{view.problem.title}</p>
              <p className="mt-1 text-sm text-muted">{L("Your edit is as it was.")} {view.problem.todo}</p>
            </div>
          ) : null}

          {(versions.length && ready) || working || ["failed", "cancelled"].includes(p.state) ? (
            <div className="flex min-h-0 flex-col rounded-[var(--radius-lg)] border border-line">
              <ul className="flex max-h-[42vh] min-h-32 flex-col gap-5 overflow-y-auto p-5" aria-label={L("Your changes")} data-testid="conversation">
                {(view.not_done ?? []).map((d) => <li key={d} dir="auto" data-testid="not-done" className="text-sm text-ink-2">{d.charAt(0).toUpperCase() + d.slice(1)}.</li>)}
                {view.conversation.every((t) => t.outcome === "made") && !pending ? <li className="text-sm text-muted">{waits ? L("Ask anything about this edit while you wait. Changes can be made when the film is here.") : L("Say what to change, in any words. Only that changes.")}</li> : null}
                {view.conversation.map((t) => <Said key={`${t.at}`} t={t} seek={t.version_to === (watching ?? view.shows) ? seek : undefined} />)}
                {cost && !pending ? <li><p dir="auto" className="ms-auto w-fit max-w-[85%] rounded-2xl bg-surface px-4 py-2.5 text-sm">{cost.request}</p></li> : null}
                {pending || reply ? <li className="flex flex-col gap-2"><p dir="auto" className="ms-auto w-fit max-w-[85%] rounded-2xl bg-surface px-4 py-2.5 text-sm">{pending ?? reply?.to}</p>{reply && !pending ? <p dir="auto" data-testid="answer" className="max-w-[92%] text-sm">{sentence(reply.text)}</p> : null}</li> : null}
                <div ref={end} />
              </ul>
              {waiting && consent ? (
                <div className="border-t border-line p-3">
                  <ConsentCard consent={consent} ar={isArabic(waiting)} busy={acting !== null} onSay={(answer) => void sayConsent(answer)} />
                </div>
              ) : null}
              {cost ? (
                <div className="border-t border-line p-3">
                  <CostCard asked={cost.asked} ar={isArabic(cost.request)} busy={acting !== null} onYes={() => void yesToCost()} onNo={() => { setText((t) => t || cost.request); setCost(null); }} />
                </div>
              ) : null}
              <form onSubmit={ask} className="border-t border-line p-3">
                {turns < 2 && !waits ? (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {suggested.map((t) => <button key={t} type="button" dir="auto" disabled={!idle} onClick={() => setText(t)} className="min-h-8 rounded-full border border-line px-3 text-xs text-ink-2 hover:bg-surface disabled:opacity-50">{t}</button>)}
                  </div>
                ) : null}
                <div className="flex items-end gap-2">
                  <label htmlFor="ask" className="sr-only">{waits ? L("Ask about this edit") : L("What should change?")}</label>
                  <textarea
                    id="ask" rows={2} maxLength={2000} dir={text ? "auto" : undefined} value={text} disabled={acting !== null || waiting !== null} placeholder={waits ? L("Did you use my reference?") : suggested[0]}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    className="min-h-11 flex-1 resize-none rounded-[var(--radius-md)] bg-transparent px-2 py-2 placeholder:text-muted disabled:opacity-60"
                  />
                  <button type="submit" aria-label={waits ? L("Ask") : L("Change it")} disabled={acting !== null || waiting !== null || !text.trim()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-40"><ArrowUp aria-hidden className="size-5" /></button>
                </div>
              </form>
            </div>
          ) : null}
          {error ? <p role="alert" className="field-error">{L(error)}</p> : null}

          {ready && timeline?.data.voice_over ? (
            <VoicePanel
              key={JSON.stringify(timeline.data.voice_over)} now={timeline.data.voice_over} disabled={!idle}
              onListen={() => player.current?.pause()} onAsk={askFor}
            />
          ) : null}

          <StyleNote view={view} />
          {ready && timeline?.data.why?.length && (watching === null || watching === p.version) ? <WhyLine why={timeline.data.why} /> : null}

          {made.length > 1 ? (
            <details className="text-sm" data-testid="versions">
              <summary className="cursor-pointer text-muted">{L("All {0} versions", made.length)}</summary>
              <ol className="mt-3 divide-y divide-line border-y border-line">
                {[...made].reverse().map((v) => (
                  <li key={v.version} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate" dir="auto">{v.made_by}</span>
                      {v.version === view.shows ? <span className="text-xs text-muted">{L("Current")}</span> : null}
                    </span>
                    {v.preview ? <Button variant="ghost" aria-pressed={(watching ?? view.shows) === v.version} onClick={() => setWatching(v.version)}>{L("Watch")}</Button> : null}
                  </li>
                ))}
              </ol>
            </details>
          ) : null}

          <div className="flex flex-wrap items-center gap-1">
            {ready ? <Button variant="ghost" className="text-muted" disabled={!idle} onClick={() => void saveStyle(shown?.version ?? p.version)}>{L("Save this look as a style")}</Button> : null}
            <ConfirmButton
              ask={L("Yes, delete it")} disabled={acting !== null}
              onConfirm={() => void act("delete", `projects/${id}`, undefined, "DELETE").then((r) => r.ok && router.push("/genesis"))}
            >
              {L("Delete")}
            </ConfirmButton>
          </div>
          {note ? <p role="status" className="text-sm" data-testid="style-saved"><bdi className="block">{L(note.said)}</bdi> <Link href={`/genesis/style/${note.id}`} className="underline underline-offset-4">{L("See the style")}</Link></p> : null}
          {exported ? <p className="text-sm text-muted">{L("Exported. Changing the edit again makes a new version to export.")} <ButtonLink href="/genesis/new" variant="ghost">{L("New edit")}</ButtonLink></p> : null}
        </aside>

        <div className="min-w-0 lg:col-start-1">
          {ready || (working && angles) ? (
            <AnglesPanel
              id={id} version={p.version} aspect={p.aspect_ratio} idle={idle && ready} open={angles} onOpen={setAngles} onPlay={() => player.current?.pause()}
              onTake={(f) => void take(`${f.n}/use`)} onMix={(opening, rest) => void take("mix", { opening, rest })}
            />
          ) : null}
          {timeline && (ready || (working && hasEdit)) ? (
            <div className="mt-6">
              <TimelineView
                key={timeline.of} timeline={timeline.data} now={at} onSeek={look} onPlay={seek} film={uri ? mediaUrl(id, uri) : null}
                arabic={arabic} onAsk={askFor} disabled={!idle || (watching !== null && watching !== p.version)} busy={acting !== null}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
