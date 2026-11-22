/**
 * A stream's chat replay, read in the browser and counted per second of the video (what Clips sends Era's engine:
 * a few hundred KB for an 8-hour stream, never the messages themselves). The moments chat exploded become clip
 * candidates.
 *
 * Reads the files streamers already have:
 *   - Twitch chat downloaded with TwitchDownloader (JSON: comments[].content_offset_seconds, message.body/fragments);
 *   - YouTube live chat replay as saved by yt-dlp (one JSON object a line: replayChatItemAction.videoOffsetTimeMsec);
 *   - chat-downloader's JSON (a list of { time_in_seconds, message });
 *   - plain text or CSV with a timestamp on each line ("[1:02:03] name: message", "01:02:03,name,message").
 */

export type ChatCounts = { perSecond: number[]; hypePerSecond: number[]; messages: number; seconds: number };

/** Ten hours: the longest stream Clips counts chat for. */
export const MAX_CHAT_SECONDS = 36_000;

const HYPE_WORDS = new Set(
  [
    "kekw", "lul", "lulw", "omegalul", "pogchamp", "pog", "poggers", "pogu", "pogchamp", "monkas", "kappa", "ez", "w", "ww",
    "www", "clap", "catjam", "icant", "lmao", "lmfao", "lol", "lool", "loool", "xd", "rofl", "omg", "wtf", "noway", "kek",
    "sheesh", "goated", "clip", "clipit", "+1", "f", "ff", "letsgo", "letsgooo", "pepelaugh", "aware", "copium", "gigachad",
    "ratio", "hahaha", "haha", "dead", "💀", "😂", "🤣", "🔥", "😱", "🤯", "😭",
  ],
);
const HYPE_PHRASE = /\b(no way|let'?s go+|clip (it|that)|oh my god|what the|holy|insane|crazy|bro what)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;

/** A message that's a reaction rather than conversation: an emote, a laugh, a "no way", or a burst of caps. */
export function isHype(text: string, hadEmote = false): boolean {
  if (hadEmote) return true;
  const t = text.trim();
  if (!t) return false;
  if (HYPE_PHRASE.test(t)) return true;
  const words = t.toLowerCase().replace(/[!?.,]+/g, " ").split(/\s+/).filter(Boolean);
  if (words.length && words.length <= 4 && words.some((w) => HYPE_WORDS.has(w) || /^(ha){2,}h?$|^l+o+l+$|^w+$/.test(w))) return true;
  if (EMOJI.test(t) && t.length <= 12) return true;
  const letters = t.replace(/[^A-Za-z]/g, "");
  return letters.length >= 3 && letters.length <= 24 && letters === letters.toUpperCase() && /[A-Z]{3}/.test(letters);
}

/** "1:02:03", "02:03", "1:02:03.5" → seconds (or NaN). */
export function parseClock(s: string): number {
  const m = s.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d+))?$/);
  if (!m) return Number.NaN;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + (m[4] ? Number(`0.${m[4]}`) : 0);
}

type Msg = { t: number; text: string; emote: boolean };

function* fromJson(doc: unknown): Generator<Msg> {
  if (Array.isArray(doc)) {
    for (const c of doc as Record<string, unknown>[]) {
      const t = Number(c.time_in_seconds ?? c.timestamp_seconds ?? c.offset ?? Number.NaN);
      const text = String(c.message ?? c.text ?? "");
      const emote = Array.isArray(c.emotes) && c.emotes.length > 0;
      if (Number.isFinite(t)) yield { t, text, emote };
    }
    return;
  }
  const comments = (doc as { comments?: unknown[] })?.comments;
  if (Array.isArray(comments)) {
    for (const c of comments as Record<string, unknown>[]) {
      const t = Number(c.content_offset_seconds ?? Number.NaN);
      const message = (c.message ?? {}) as { body?: string; fragments?: { text?: string; emoticon?: unknown }[]; emoticons?: unknown[] };
      const text = message.body ?? (message.fragments ?? []).map((f) => f.text ?? "").join("");
      const emote = (message.fragments ?? []).some((f) => !!f.emoticon) || (message.emoticons?.length ?? 0) > 0;
      if (Number.isFinite(t)) yield { t, text, emote };
    }
  }
}

function* fromYtLine(line: Record<string, unknown>): Generator<Msg> {
  const replay = line.replayChatItemAction as { actions?: unknown[]; videoOffsetTimeMsec?: string } | undefined;
  if (!replay) return;
  const t = Number(replay.videoOffsetTimeMsec) / 1000;
  if (!Number.isFinite(t)) return;
  for (const a of (replay.actions ?? []) as Record<string, unknown>[]) {
    const item = (a.addChatItemAction as { item?: Record<string, unknown> } | undefined)?.item;
    const r = (item?.liveChatTextMessageRenderer ?? item?.liveChatPaidMessageRenderer) as { message?: { runs?: { text?: string; emoji?: unknown }[] } } | undefined;
    if (!r) continue;
    const runs = r.message?.runs ?? [];
    yield { t, text: runs.map((x) => x.text ?? "").join(""), emote: runs.some((x) => !!x.emoji) };
  }
}

function* fromText(text: string): Generator<Msg> {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\[?((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)\]?\s*[,;\t ]\s*(.*)$/);
    if (!m) continue;
    const t = parseClock(m[1]);
    if (!Number.isFinite(t)) continue;
    // "name: message", or CSV "name,message": the message is what follows the speaker's name
    const rest = m[2];
    const msg = rest.includes(": ") ? rest.slice(rest.indexOf(": ") + 2) : rest.split(/[,\t;]/).slice(1).join(",") || rest;
    yield { t, text: msg, emote: false };
  }
}

/** Counts a chat replay file's messages per second (and the hype ones). Throws when nothing in it has a time. */
export function countChat(fileText: string): ChatCounts {
  const msgs: Msg[] = [];
  const body = fileText.replace(/^﻿/, "").trim();
  let parsed = false;
  if (body.startsWith("{") || body.startsWith("[")) {
    try {
      msgs.push(...fromJson(JSON.parse(body)));
      parsed = msgs.length > 0;
    } catch {
      // not one JSON document: maybe one object a line (yt-dlp's live chat)
    }
    if (!parsed) {
      for (const line of body.split(/\r?\n/)) {
        if (!line.trim().startsWith("{")) continue;
        try {
          msgs.push(...fromYtLine(JSON.parse(line)));
        } catch {
          // a broken line: skip it
        }
      }
      parsed = msgs.length > 0;
    }
  }
  if (!parsed) msgs.push(...fromText(body));
  if (!msgs.length) throw new Error("No timed chat messages found in that file.");
  const last = Math.min(MAX_CHAT_SECONDS, Math.ceil(Math.max(...msgs.map((m) => m.t))) + 1);
  const perSecond = new Array<number>(last).fill(0);
  const hypePerSecond = new Array<number>(last).fill(0);
  let messages = 0;
  for (const m of msgs) {
    const i = Math.floor(m.t);
    if (i < 0 || i >= last) continue;
    perSecond[i] += 1;
    if (isHype(m.text, m.emote)) hypePerSecond[i] += 1;
    messages += 1;
  }
  return { perSecond, hypePerSecond, messages, seconds: last };
}
