"use client";

import { useEffect, useId, useState } from "react";
import { Download, Loader2, Mic } from "lucide-react";

import { VOICE_LIBRARY, VOICE_STYLES, voiceLabel } from "@/lib/voice/library";
import { VOICEOVER_LANGUAGES, detectLanguage, warmVoiceWorker } from "@/lib/voice/language";

/** Era's designed voices (ids match /api/generate-voiceover). */
const VOICES = VOICE_LIBRARY.map((v) => ({ id: v.id, label: voiceLabel(v) }));

const MAX = 5_000;

/** A voiceover on its own: type the words, pick a voice, listen and download. */
export function VoiceTool() {
  const ids = { text: useId(), voice: useId(), style: useId(), language: useId() };
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<string>("nova");
  const [style, setStyle] = useState<string>("");
  const [language, setLanguage] = useState<string>(""); // "": detected from the script
  const spoken = language || (text.trim() ? detectLanguage(text) : (VOICE_LIBRARY.find((v) => v.id === voice)?.language ?? "en"));
  // Start the speech worker for the script's language as soon as the tool opens and whenever that language
  // changes: by the time the script is typed, it's ready.
  useEffect(() => {
    warmVoiceWorker(spoken);
  }, [spoken]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audio, setAudio] = useState<{ url: string; label: string } | null>(null);

  async function make() {
    const script = text.trim();
    if (!script || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/generate-voiceover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: script, voice, language: spoken, ...(style ? { style } : {}) }) });
      const data = (await res.json().catch(() => ({}))) as { audioUrl?: string; voiceLabel?: string; error?: string };
      if (!res.ok || !data.audioUrl) {
        setError(data.error ?? "The voiceover couldn’t be made. Please try again.");
        return;
      }
      setAudio({ url: data.audioUrl, label: VOICES.find((v) => v.id === voice)?.label ?? "Voiceover" });
    } catch {
      setError("Couldn’t reach Era. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[18px] border border-line bg-raised p-4 sm:p-5">
      <label htmlFor={ids.text} className="block text-sm font-medium">
        What should the voice say?
      </label>
      <textarea
        id={ids.text}
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX))}
        rows={4}
        dir="auto"
        placeholder="Golden hour hits different. Here’s how we shot it…"
        className="block w-full resize-y rounded-xl border border-line-strong bg-bg px-3 py-2 text-[1rem] outline-none focus:border-[var(--focus)]"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={ids.voice} className="sr-only">
          Voice
        </label>
        <select id={ids.voice} value={voice} onChange={(e) => setVoice(e.target.value)} className="h-11 min-w-0 flex-1 rounded-full border border-line-strong bg-bg px-3 text-sm sm:flex-none">
          {VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <label htmlFor={ids.style} className="sr-only">
          Delivery
        </label>
        <select id={ids.style} value={style} onChange={(e) => setStyle(e.target.value)} className="h-11 min-w-0 rounded-full border border-line-strong bg-bg px-3 text-sm">
          {VOICE_STYLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <label htmlFor={ids.language} className="sr-only">
          Language
        </label>
        <select id={ids.language} value={language} onChange={(e) => setLanguage(e.target.value)} className="h-11 min-w-0 rounded-full border border-line-strong bg-bg px-3 text-sm">
          <option value="">Auto ({VOICEOVER_LANGUAGES.find((l) => l.id === spoken)?.label ?? "English"})</option>
          {VOICEOVER_LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => void make()} disabled={busy || !text.trim()} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-on-accent disabled:opacity-40">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Mic className="size-4" aria-hidden />} Make voiceover
        </button>
        <span className="text-xs text-muted">{text.length.toLocaleString("en-US")} / {MAX.toLocaleString("en-US")}</span>
      </div>
      <div aria-live="polite">
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        {audio && (
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <audio src={audio.url} controls className="h-10 w-full max-w-sm" />
            {audio.url.startsWith("data:") && (
              <a href={audio.url} download="era-voiceover.mp3" className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4">
                <Download className="size-4" aria-hidden /> Download
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
