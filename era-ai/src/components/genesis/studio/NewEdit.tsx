"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { MyMedia, useOwnMedia } from "./MyMedia";
import { ReferencePicker, type ExampleState } from "./ReferencePicker";
import { Dropzone, lostItem, unheard, useUploads, type Item } from "./Uploads";
import { engine, isPhoto, readDraft, saveDraft, type Project, type Style } from "./engine";
import { whichFilm } from "./likethis";
import { saysShape, shapeAsked, shapeIn, wasPressed } from "./shapes";
import { inShort, says } from "./styles";
import { Say, useSay, useTongue, wroteIn } from "./Room";

const upright = (files: { tall?: boolean }[]) => files.length > 0 && files.every((f) => f.tall);

const SHAPES = [{ id: "9:16", label: "Tall" }, { id: "1:1", label: "Square" }, { id: "16:9", label: "Wide" }] as const;
const IDEAS = {
  en: ["Make it fire", "Calm and cinematic", "Short and punchy, for ads", "Tell it like a story", "خليها نار"],
  ar: ["خليها نار", "هادي وسينمائي", "قصير وقوي، لإعلان", "احكيها زي قصة"],
};

/** Autopilot: footage, a few words, start. The files upload while the customer is still writing. */
export function NewEdit({ who }: { who?: string }) {
  const L = useSay();
  const tongue = useTongue();
  const router = useRouter();
  const up = useUploads();
  const own = useOwnMedia();
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<string>("9:16");
  const [pressed, setPressed] = useState(false); // they chose a shape themselves: what they wrote does not move it any more
  const [style, setStyle] = useState("auto");
  const [styles, setStyles] = useState<Style[] | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [example, setExample] = useState(false); // the form for an example film is open
  const [offered, setOffered] = useState(false); // example films can be used here
  const [rested, setRested] = useState(""); // what was written when they stopped typing
  const [without, setWithout] = useState<string | null>(null); // words they want to go on with although no example is there
  const [stopped, setStopped] = useState(false); // they pressed the button and were asked for the example instead
  const [starting, setStarting] = useState(false);
  const [exampleState, setExampleState] = useState<ExampleState>("none");
  const [sending, setSending] = useState<string | null>(null); // the name of an example film that has not been learned yet
  const [lostExample, setLostExample] = useState<string | null>(null); // one that had not arrived when the page was closed
  const [waiting, setWaiting] = useState(false); // they pressed the button while something was still on its way
  const [error, setError] = useState<string | null>(null);
  const key = useRef("");
  const restored = useRef(false);
  const { setItems } = up;

  useEffect(() => {
    const t = setTimeout(() => {
      const d = readDraft(who);
      if (d) {
        setPrompt(d.prompt);
        setAspect(d.aspect);
        setPressed(wasPressed(d, upright(d.files)));
        setStyle(d.style);
        setItems([...d.files.map((f): Item => ({ key: f.id, name: f.name, size: f.size, sent: f.size, state: "ready", uploadId: f.id, seconds: f.seconds, tall: f.tall, sound: f.sound })), ...(d.unsent ?? []).map(lostItem)]);
        setReference(d.reference ?? null);
        setLostExample(d.example ?? null);
      }
      restored.current = true;
    }, 0);
    void engine<Style[]>("styles").then((r) => setStyles(r.ok ? r.data.filter((s) => s.enabled && says(s).length) : []));
    return () => clearTimeout(t);
  }, [setItems, who]);

  // "always" is not one of the styles to choose from: it counts for all of them
  const every = styles?.find((s) => s.every_film);
  const mine = styles?.filter((s) => !s.every_film) ?? [];
  const picked = style === "auto" || style === "none" || !styles || mine.some((s) => s.profile_id === style) ? style : "auto"; // it was deleted meanwhile
  const starts = picked === "auto" ? mine.find((s) => s.for_new_films) : mine.find((s) => s.profile_id === picked);

  // "Edit my video like this." with nothing to look at: ask before a film is made that cannot be what they meant
  const words = prompt.trim();
  const which = reference || without === words ? null : whichFilm(words, offered);
  // "a wide video for YouTube", written while the shape still stands on Tall
  const written = pressed ? null : shapeIn(words, upright(up.items));
  const shape = written ?? aspect;
  const chosen = pressed || written !== null; // until then no shape is marked: pressing a marked one would not be noticed
  useEffect(() => {
    const t = setTimeout(() => setRested(words), 800);
    return () => clearTimeout(t);
  }, [words]);
  const canFollow = useCallback(() => setOffered(true), []);

  const ready = up.items.filter((i) => i.state === "ready");
  const moving = up.items.some((i) => ["waiting", "sending", "checking"].includes(i.state));
  useEffect(() => {
    if (!restored.current) return;
    saveDraft({ files: ready.map((i) => ({ id: i.uploadId!, name: i.name, size: i.size, seconds: i.seconds, tall: i.tall, sound: i.sound })), prompt, aspect, pressed, style: picked, reference, example: sending ?? lostExample, who,
      unsent: up.items.filter((i) => i.state !== "ready" && !i.refused).map((i) => ({ name: i.name, size: i.size })) });
  }); // cheap, and always the latest

  // photos dropped among the videos are pictures to show, not footage to cut
  function sort(files: File[]) {
    const photos = own.list && own.list !== "off" ? files.filter(isPhoto) : [];
    if (photos.length) own.choose((all) => [...all, ...photos]);
    const videos = files.filter((f) => !photos.includes(f));
    if (videos.length) up.add(videos);
  }

  async function make() {
    setStarting(true);
    setError(null);
    key.current ||= crypto.randomUUID();
    const r = await engine<{ project: Project }>("projects", "POST", {
      upload_ids: ready.map((i) => i.uploadId), instruction: words, ...shapeAsked(aspect, pressed, words, upright(up.items)), client_key: key.current,
      ...(picked === "none" ? { dna_mode: "none" } : picked === "auto" ? {} : { dna_profile_id: picked }),
      ...(reference ? { reference_id: reference } : {}),
    });
    if (r.ok) {
      wroteIn(words);
      saveDraft(null);
      restored.current = false;
      router.push(`/genesis/${r.data.project.project_id}`);
      return;
    }
    setStarting(false);
    if (r.status === 404 && !reference) {
      setItems([]);
      setError("These uploads are no longer on the server (they are kept for a day). Add your videos again.");
    } else setError(r.status === 404 ? "Your videos or your example film are no longer on the server. Add your videos again, or choose another example." : r.error);
  }

  function start(e: FormEvent) {
    e.preventDefault();
    if (starting) return;
    const missing = up.items.find((i) => i.state === "failed");
    if (missing) return setError(L(missing.refused ? "{0} is not here yet. Remove it to go on." : missing.lost ? "{0} is not here yet. Choose it again, or remove it to go on." : "{0} is not here yet. Try it again, or remove it to go on.", missing.name));
    if (!ready.length && !moving) return setError("Add a video first. ضيف فيديو الأول.");
    if (!moving && unheard(up.items)) return setError("Add a video with sound first. ضيف فيديو فيه صوت الأول.");
    if (which) {
      setRested(words);
      setStopped(true);
      setError(which.arabic ? "اختار المثال الأول، أو كمّل من غيره." : "Choose the example first, or go on without one.");
      return;
    }
    if (lostExample && exampleState === "none") return setError("Your example film had not arrived. Add it again, or go on without it.");
    if (exampleState === "rights") return setError("Tick the box under your example film, or cancel the example.");
    if (exampleState === "failed") return setError("Your example film could not be used. Remove it to go on without it, or add another one.");
    if (moving || exampleState === "sending" || exampleState === "studying") {
      setError(null);
      return setWaiting(true); // the edit starts by itself as soon as everything is here
    }
    void make();
  }

  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      const bad = up.items.find((i) => i.state === "failed");
      if (bad || (!moving && (!ready.length || unheard(up.items)))) {
        setWaiting(false);
        setError(bad ? L("{0} did not arrive, so the edit has not started. Try it again, or remove it.", bad.name) : "The edit has not started: add a video with sound first.");
      } else if (moving) {
        // still on its way
      } else if (exampleState === "ready" || (exampleState === "none" && !reference)) {
        setWaiting(false);
        void make();
      } else if (exampleState === "failed" || exampleState === "rights") {
        setWaiting(false);
        setError("Your example film could not be used, so the edit has not started. Remove it to go on without it, or add another one.");
      }
    }, 0);
    return () => clearTimeout(t);
  }, [waiting, exampleState, up.items, reference]); // eslint-disable-line react-hooks/exhaustive-deps -- make() reads the latest form

  const learns = useCallback((s: ExampleState, name?: string) => {
    setExampleState(s);
    setSending(name ?? null);
    if (s !== "none") setLostExample(null);
  }, []);

  function addExample() {
    setExample(true);
    setError(null);
    document.getElementById("reference-title")?.scrollIntoView({ block: "center" });
  }

  function goOn() {
    setWithout(words);
    setError(null);
    if (stopped && ready.length && !moving) void make();
  }

  return (
    <form onSubmit={start} className="grid gap-10 lg:grid-cols-12" aria-labelledby="new-title">
      <div className="lg:col-span-7">
        <h1 id="new-title" className="t-h2">{L("Footage in.")}</h1>
        <div className="mt-6">
          <Dropzone items={up.items} onAdd={sort} onRemove={up.remove} onRetry={up.retry} disabled={starting} photos={Boolean(own.list && own.list !== "off")} />
          <div className="mt-3 text-sm text-muted" data-testid="needs-speech">
            {tongue === "ar" ? null : <p>Era edits videos in which somebody speaks. Films without speech come later.</p>}
            <p lang="ar" dir="rtl">لازم حد يكون بيتكلم في الفيديو. الأفلام من غير كلام جاية بعدين.</p>
          </div>
        </div>
        {own.list && own.list !== "off" ? (
          <section aria-labelledby="own-title" className="mt-8">
            <h2 id="own-title" className="t-label text-muted">{L("Your own pictures (optional)")}</h2>
            <p className="mb-3 mt-1 text-sm text-muted">{L("Photos and clips Era can show at the moment you talk about them.")}</p>
            <MyMedia own={own} compact disabled={starting} />
          </section>
        ) : null}
      </div>

      <div className="flex flex-col gap-8 lg:col-span-5">
        <div>
          <label htmlFor="prompt" className="t-label block text-muted">{L("What do you want?")}</label>
          <textarea
            id="prompt" rows={3} maxLength={2000} dir={prompt ? "auto" : undefined} value={prompt} disabled={starting} onChange={(e) => setPrompt(e.target.value)} placeholder={L("Make it fire")}
            className="mt-3 block w-full rounded-[var(--radius-md)] border border-line-strong bg-raised p-4 text-lg placeholder:text-muted"
          />
          <div className="mt-3 flex flex-wrap gap-2" aria-label={L("Ideas")}>
            {IDEAS[tongue].map((t) => (
              <button key={t} type="button" dir="auto" onClick={() => setPrompt(t)} className="min-h-9 rounded-full border border-line px-3 text-sm text-ink-2 hover:border-line-strong hover:bg-surface">{t}</button>
            ))}
          </div>
          {which && rested === words ? (
            <div role="status" dir={which.arabic ? "rtl" : "ltr"} lang={which.arabic ? "ar" : "en"} className="mt-4 rounded-[var(--radius-md)] border border-line-strong bg-surface p-4" data-testid="which-film">
              <p>{which.ask}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {offered ? <Button variant="outline" type="button" disabled={starting} onClick={addExample}>{which.add}</Button> : null}
                <Button variant="ghost" type="button" disabled={starting} onClick={goOn}>{which.without}</Button>
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <ChoiceGroup legend={L("Shape")} options={SHAPES.map((s) => ({ ...s, label: L(s.label) }))} value={chosen ? (shape as (typeof SHAPES)[number]["id"]) : null} onChange={(s) => { setPressed(true); setAspect(s); }} />
          {written && rested === words ? <p role="status" dir="auto" className="field-hint" data-testid="shape-as-written">{saysShape(written, words)}</p>
            : !chosen ? <p className="field-hint" data-testid="shape-open">{L("Choose one, or leave it to Era: a short film is tall, a long one may be wide.")}</p> : null}
        </div>

        {styles === null ? null : mine.length ? (
          <div>
            <label htmlFor="style" className="t-label block text-muted">{L("Your style")}</label>
            <select id="style" value={picked} disabled={starting} onChange={(e) => setStyle(e.target.value)} className="mt-3 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3">
              <option value="auto">{L("The one that fits (automatic)")}</option>
              {mine.map((s) => <option key={s.profile_id} value={s.profile_id}>{s.name}</option>)}
              <option value="none">{L("No style, surprise me")}</option>
            </select>
            {starts ? <p className="field-hint" data-testid="starts-from"><Say k="Starts from {0}: {1}" v={[<bdi key="n">{starts.name}</bdi>, <bdi key="s">{inShort(starts, L)}</bdi>]} /></p> : null}
            {every && picked !== "none" ? <p className="field-hint" data-testid="in-every-edit"><Say k="In every edit: {0}" v={[<bdi key="s">{inShort(every, L)}</bdi>]} /></p> : null}
            <p className="field-hint">{picked === "none" ? L("Nothing you saved is used for this edit.") : L("What you write above always wins over your style.")}</p>
          </div>
        ) : (
          <div className="rounded-[var(--radius-lg)] border border-line p-5">
            <p className="flex items-center gap-2 font-medium"><Fingerprint aria-hidden className="size-4" /> {L("Make it yours first")}</p>
            <p className="mt-1 text-sm text-muted">{L("Pick between short clips made from this video. About two minutes, and every edit after that starts from your taste.")}</p>
            <Button
              variant="outline" className="mt-4" disabled={!ready.length || starting}
              onClick={() => router.push(`/genesis/style?from=${encodeURIComponent(ready[0].uploadId!)}`)}
            >
              {L("Take the style test")}
            </Button>
            {ready.length ? null : <p className="field-hint">{L("Add a video first: the examples are made from it.")}</p>}
          </div>
        )}

        <ReferencePicker value={reference} onChange={setReference} adding={example} onAdding={setExample} onOffered={canFollow} onState={learns} disabled={starting} />
        {lostExample ? (
          <div role="status" className="-mt-4 rounded-[var(--radius-md)] border border-line-strong bg-surface p-4 text-sm" data-testid="lost-example">
            <p><Say k="Your example film {0} had not arrived when the page was closed." v={[<bdi key="n">{lostExample}</bdi>]} /></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" type="button" onClick={addExample}>{L("Add it again")}</Button>
              <Button variant="ghost" type="button" onClick={() => { setLostExample(null); setError(null); }}>{L("Go on without it")}</Button>
            </div>
          </div>
        ) : null}

        <div>
          <Button type="submit" size="lg" disabled={starting || waiting} aria-busy={starting || waiting} arrow className="w-full">
            {starting ? L("Starting") : waiting ? (moving ? L("Uploading your video first") : L("Learning from your example first")) : L("Make my edit")}
          </Button>
          {waiting ? <p role="status" className="field-hint select-none">{moving ? L("Your edit starts by itself as soon as your video has arrived. Keep this page open.") : <>{L("Your edit starts by itself as soon as Era has learned the style. Keep this page open.")} {L("Learning from an example usually takes one to two minutes.")}</>} <button type="button" className="underline underline-offset-4" onClick={() => setWaiting(false)}>{L("Stop waiting")}</button></p> : null}
          {error ? <p role="alert" dir="auto" className="field-error">{L(error)}</p> : null}
        </div>
      </div>
    </form>
  );
}
