"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { MOST_LETTERS, NO_VOICE, WAYS, WHO, isArabic, sampleOf, voiceRequest, type VoiceOver, type Way, type Who } from "./voices";

/**
 * A ready-made voice reads the customer's words in front of the edit. The choice is sent as an ordinary change in words, so
 * it is told, checked and undone like every other one. Give it a `key` that changes with the voice-over: it starts from that.
 */
export function VoicePanel({ now, disabled, onListen, onAsk }: { now: VoiceOver; disabled: boolean; onListen: () => void; onAsk: (request: string) => Promise<boolean> }) {
  const [text, setText] = useState(now.text);
  const [who, setWho] = useState<Who>(now.who || "woman");
  const [way, setWay] = useState<Way>(now.way || "natural");
  const [playing, setPlaying] = useState(false);
  const [silent, setSilent] = useState(false); // the sample could not be played
  const box = useRef<HTMLDetailsElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const field = useId();
  const there = now.seconds > 0;
  const request = voiceRequest({ text, who, way }, now);
  const arabic = !now.arabic && isArabic(text);

  const stop = () => {
    audio.current?.pause();
    setPlaying(false);
  };
  useEffect(() => {
    const a = audio.current;
    return () => a?.pause();
  }, []);

  function listen(w: Who, y: Way) {
    const a = audio.current;
    if (!a) return;
    onListen();
    setSilent(false);
    a.src = sampleOf(w, y);
    setPlaying(true);
    void a.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") return; // another one was picked before this one began
      setPlaying(false);
      setSilent(true);
    });
  }
  /** While somebody is listening, another voice is heard as soon as it is picked. */
  function pick(w: Who, y: Way) {
    setWho(w);
    setWay(y);
    if (playing) listen(w, y);
  }

  async function send(words: string) {
    stop();
    if ((await onAsk(words)) && box.current) box.current.open = false;
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (request && !arabic && !disabled) void send(request);
  }

  const by = there && now.who ? `${WHO.find((w) => w.id === now.who)?.label}, ${WAYS.find((w) => w.id === now.way)?.label.toLowerCase() ?? now.way}` : there ? "At the start of this edit" : "None";
  return (
    <details ref={box} className="rounded-[var(--radius-lg)] border border-line p-5" data-testid="voice-over" onToggle={(e) => !e.currentTarget.open && stop()}>
      <summary className="cursor-pointer text-sm"><span className="font-medium">Voice-over</span> <span className="text-muted">{by}</span></summary>
      <form onSubmit={submit}>
        <p className="mt-1 text-sm text-muted">A ready-made voice reads your words before the edit begins, over pictures from your video.</p>
        <label htmlFor={field} className="mt-4 block text-sm font-medium">What should it say?</label>
        <textarea
          id={field} rows={3} maxLength={MOST_LETTERS} dir="auto" value={text} disabled={disabled} onChange={(e) => setText(e.target.value)}
          aria-describedby={`${field}-note`} aria-invalid={arabic || undefined}
          className="mt-2 w-full resize-y rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 py-2 disabled:opacity-60"
        />
        <div id={`${field}-note`}>
          {arabic ? (
            <p role="alert" className="field-error">The ready-made voices read only English for now. <span dir="rtl" lang="ar" className="block">الأصوات الجاهزة بتقرا إنجليزي بس دلوقتي.</span></p>
          ) : (
            <p className="field-hint">{now.arabic ? "" : "In English for now. "}{text.length > MOST_LETTERS * 0.75 ? `${MOST_LETTERS - text.length} letters left.` : "One or two sentences work best."}</p>
          )}
        </div>
        <ChoiceGroup legend="Who reads it" options={WHO} value={who} onChange={(w) => pick(w, way)} className="mt-4" />
        <ChoiceGroup legend="How it is read" options={WAYS} value={way} onChange={(y) => pick(who, y)} className="mt-4" />
        <audio ref={audio} preload="none" onEnded={() => setPlaying(false)} />
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button variant="outline" aria-pressed={playing} onClick={() => (playing ? stop() : listen(who, way))}>
            {playing ? <Square aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />} {playing ? "Stop" : "Listen to this voice"}
          </Button>
          <Button type="submit" disabled={disabled || !request || arabic}>{there ? "Change the voice-over" : "Add the voice-over"}</Button>
          {there ? <Button variant="ghost" className="text-muted" disabled={disabled} onClick={() => void send(NO_VOICE)}>Take it out</Button> : null}
        </div>
        {silent ? <p role="alert" className="field-error">The sample could not be played. Try again.</p> : null}
      </form>
    </details>
  );
}
