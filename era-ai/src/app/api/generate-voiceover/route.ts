import { NextResponse } from "next/server";
import { detectLanguage } from "@/lib/voice/language";
import { getAccount } from "@/lib/account";
import { requirePlanFeature } from "@/lib/plan-access";
import { getStorage } from "@/lib/storage";
import { voiceoverKey } from "@/lib/studio/media";
import { epochVoiceover, libraryVoiceId } from "@/lib/voice/epoch-voiceover";

export const runtime = "nodejs";

const VOICE_MAP: Record<string, { seVoice: string; label: string; lang: string }> = {
  adam: { seVoice: "Brian", label: "Adam · Deep Narrative", lang: "en-GB" },
  rachel: { seVoice: "Amy", label: "Rachel · Crisp Studio", lang: "en-GB" },
  antoni: { seVoice: "Matthew", label: "Antoni · Dynamic Creator", lang: "en-US" },
  bella: { seVoice: "Joanna", label: "Bella · Warm Editorial", lang: "en-US" },
  marcus: { seVoice: "Russell", label: "Marcus · Bold Cinematic", lang: "en-AU" },
  tariq: { seVoice: "Zeina", label: "Tariq · Arabic Studio", lang: "ar" },
  layla: { seVoice: "Zeina", label: "Layla · Arabic Narrative", lang: "ar" },
};

function buildWordTimings(text: string, wordsPerSecond = 2.8) {
  const rawWords = text.trim().split(/\s+/).filter(Boolean);
  let cursor = 0.08;
  const words = rawWords.map((word) => {
    const clean = word.replace(/[^a-zA-Z0-9']/g, "");
    const weight = Math.max(0.22, Math.min(0.65, (clean.length || 3) / (wordsPerSecond * 4.6)));
    const pauseAfter = /[.,!?;:]$/.test(word) ? 0.16 : 0.03;
    const start = Math.round(cursor * 100) / 100;
    const end = Math.round((cursor + weight) * 100) / 100;
    cursor = end + pauseAfter;
    return { word, start, end };
  });
  const duration = Math.max(1.5, Math.round((cursor + 0.25) * 100) / 100);
  const transcriptLine = `[0.00–${duration.toFixed(2)}] ${words.map((w) => `${w.word}@${w.start.toFixed(2)}`).join(" ")}`;
  return { words, duration, transcriptLine };
}

/**
 * A voiceover from a script: Era's own voice engine (designed library voices, delivery styles, any length, real word
 * times for captions). The old free endpoints below are only a last resort when the engine isn't configured.
 */
export async function POST(req: Request) {
  // Plan gating (lib/plan-features.ts): voice comes with a plan; checked before any work is done.
  const gated = await requirePlanFeature("voice");
  if (gated) return gated;
  try {
    const body = (await req.json().catch(() => ({}))) as {
      text?: string;
      voice?: string;
      /** Keep the audio in the customer's storage (for an edit to use): the answer then carries its `key`. */
      save?: boolean;
      /** Delivery: narration, conversational, excited, ad, calm, whisper, dramatic, news (left out: the voice's own). */
      style?: string;
      language?: string;
      speed?: number;
    };
    const text = (body.text ?? "").trim().slice(0, 5000);
    if (!text) {
      return NextResponse.json({ error: "Voiceover script text is required" }, { status: 400 });
    }

    const account = await getAccount();
    if (account) {
      const voice = libraryVoiceId(body.voice);
      const made = await epochVoiceover(account.id, {
        text,
        voice,
        language: body.language ?? detectLanguage(text),
        ...(body.style ? { style: body.style.slice(0, 20) } : {}),
        ...(typeof body.speed === "number" ? { speed: Math.min(1.4, Math.max(0.7, body.speed)) } : {}),
      }).catch((e: unknown) => {
        console.warn("voiceover: engine failed", e instanceof Error ? e.message : e);
        return undefined;
      });
      if (made === undefined) {
        return NextResponse.json({ error: "The voiceover couldn’t be made right now. Please try again in a minute." }, { status: 503 });
      }
      if (made) {
        const duration = Math.round(made.seconds * 100) / 100;
        const words = made.words.map((w) => ({ word: w.word, start: Math.round(w.start * 100) / 100, end: Math.round(w.end * 100) / 100 }));
        const transcriptLine = `[0.00–${duration.toFixed(2)}] ${words.map((w) => `${w.word}@${w.start.toFixed(2)}`).join(" ")}`;
        // Kept in the customer's storage and played from there: a long voiceover is too big to send back inline.
        let key: string | null = null;
        const storage = getStorage();
        if (storage) {
          key = voiceoverKey(account.id, voice, `${text}|${body.style ?? ""}|${body.speed ?? ""}`, "wav");
          await storage.put(key, made.bytes, made.contentType);
        } else if (body.save) {
          return NextResponse.json({ error: "The voiceover couldn’t be saved right now." }, { status: 503 });
        }
        const audioUrl = key ? `/api/claude/asset?key=${encodeURIComponent(key)}` : `data:${made.contentType};base64,${Buffer.from(made.bytes).toString("base64")}`;
        return NextResponse.json({
          success: true, provider: "era-voice", cost: 0, voice, voiceLabel: voice, style: made.style, text, duration, words, transcriptLine, audioUrl,
          ...(key ? { key } : {}),
        });
      }
    }

    const voiceKey = (body.voice ?? "adam").toLowerCase();
    const profile = VOICE_MAP[voiceKey] ?? VOICE_MAP.adam;
    const { words, duration, transcriptLine } = buildWordTimings(text);

    // Try free neural TTS stream (StreamElements Polly neural fallback -> Google TTS fallback, $0.00 cost)
    const chunks = text.match(/[^.!?]+[.!?]*|[^.!?]+/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
    const audioBuffers: Buffer[] = [];

    for (const chunk of chunks.slice(0, 8)) {
      const seUrl = `https://api.streamelements.com/kappa/v2/speech?voice=${encodeURIComponent(profile.seVoice)}&text=${encodeURIComponent(chunk.slice(0, 240))}`;
      const gLang = profile.lang.startsWith("ar") ? "ar" : "en";
      const gUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${gLang}&q=${encodeURIComponent(chunk.slice(0, 195))}`;

      let fetched = false;
      for (const candidateUrl of [seUrl, gUrl]) {
        try {
          const res = await fetch(candidateUrl, {
            headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
            signal: AbortSignal.timeout(12_000),
          });
          if (res.ok) {
            const arr = await res.arrayBuffer();
            if (arr.byteLength > 256) {
              audioBuffers.push(Buffer.from(arr));
              fetched = true;
              break;
            }
          }
        } catch {
          // try next free endpoint
        }
      }
      if (!fetched) break;
    }

    const combined = audioBuffers.length > 0 ? Buffer.concat(audioBuffers) : null;
    let key: string | null = null;
    if (body.save) {
      const account = await getAccount();
      const storage = getStorage();
      if (!combined || !account || !storage) {
        return NextResponse.json({ error: "The voiceover couldn’t be made right now. Please try again in a minute." }, { status: 503 });
      }
      key = voiceoverKey(account.id, voiceKey, text);
      await storage.put(key, new Uint8Array(combined), "audio/mpeg");
    }
    const dataUrl = combined
      ? `data:audio/mpeg;base64,${combined.toString("base64")}`
      : `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text.slice(0, 190))}`;

    return NextResponse.json({
      success: true,
      provider: combined ? "era-voice" : "era-voice-stream",
      cost: 0,
      voice: voiceKey,
      voiceLabel: profile.label,
      text,
      duration,
      words,
      transcriptLine,
      audioUrl: dataUrl,
      ...(key ? { key } : {}),
    });
  } catch (error) {
    console.error("[generate-voiceover]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The voiceover couldn't be made right now. Please try again in a moment." }, { status: 500 });
  }
}
