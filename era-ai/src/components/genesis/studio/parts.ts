/** One block of the timeline that was picked, and the words that ask for something about it. The engine reads the same
 *  sentences from the chat, so whatever is done here stands in the conversation and can be undone there. */

export type Part = { layer: string; start: number; end: number; label: string };
export type Wish = { id: string; label: string; request: string; /** It only answers; nothing is drawn. */ asks?: boolean };

/** 6.47 → "0:06.5": as exact as somebody can point. */
export function moment(s: number): string {
  const t = Math.max(0, Math.round(s * 10) / 10);
  const sec = Math.round((t % 60) * 10) / 10;
  const whole = Math.floor(sec);
  const tenth = Math.round((sec - whole) * 10);
  return `${Math.floor(t / 60)}:${String(whole).padStart(2, "0")}${tenth ? `.${tenth}` : ""}`;
}

const middle = (p: Part) => moment((p.start + p.end) / 2);

const NOUN: Record<string, string> = { cut: "the shot", camera: "the zoom", captions: "the captions", title: "the title", visuals: "the graphic", music: "the music", effects: "the sound effects", voice: "the voice" };

const ARABIC: Record<string, string> = { cut: "اللقطة", camera: "الزوم", captions: "الكابشن", title: "العنوان", visuals: "الرسمة", music: "المزيكا", effects: "المؤثرات", voice: "الصوت" };

/** What can be done with a block. Only what the engine can do is offered. `arabic`: the request is written the way they write; the
 *  label stays the English one, which the page translates. The engine reads both alike (its tests/genesis/test_hand_arabic.py). */
export function wishes(p: Part, arabic = false): Wish[] {
  const at = middle(p);
  const [a, b] = [moment(p.start), moment(p.end)];
  const say = (en: string, ar: string) => (arabic ? ar : en);
  const why: Wish = { id: "why", label: "Why is this here?", request: say(`Why is ${NOUN[p.layer] ?? "this"} at ${at} like this?`, `ليه ${ARABIC[p.layer] ?? "ده"} عند ${at} كده؟`), asks: true };
  switch (p.layer) {
    case "cut":
      return [
        why, { id: "boost", label: "Make it stronger", request: say(`Make the shot at ${at} stronger`, `خلي اللقطة عند ${at} أقوى`) },
        { id: "remove", label: "Cut it out", request: say(`Remove the shot at ${at}`, `شيل اللقطة عند ${at}`) },
      ];
    case "visuals":
      return [
        why,
        { id: "higher", label: "Higher", request: say(`Move the graphic higher at ${at}`, `ارفع الرسمة عند ${at}`) },
        { id: "lower", label: "Lower", request: say(`Move the graphic lower at ${at}`, `نزل الرسمة عند ${at}`) },
        { id: "remove", label: "Take it out", request: say(`Remove the graphic at ${at}`, `شيل الرسمة عند ${at}`) },
      ];
    case "camera":
      return [why, { id: "remove", label: "No zoom here", request: say(`No zoom from ${a} to ${b}`, `شيل الزوم من ${a} لحد ${b}`) }];
    case "title":
      return [why, { id: "remove", label: "Take it out", request: say("Remove the title", "شيل العنوان") }];
    case "music":
      return [
        { id: "quieter", label: "Quieter", request: say("Make the music quieter", "وطي المزيكا") }, { id: "louder", label: "Louder", request: say("Make the music louder", "علي المزيكا") },
        { id: "remove", label: "Take it out", request: say("Remove the music", "شيل المزيكا") },
      ];
    case "captions":
      return [why, { id: "remove", label: "Cut these words out", request: say(`Cut out ${a} to ${b}`, `شيل من ${a} لحد ${b}`) }];
    default:
      return [why];
  }
}

/** Shorter at its beginning or its end, as a cut. Null: nothing is taken off. */
export function trim(p: Part, from: number, to: number, arabic = false): string | null {
  const cut = (a: number, b: number) => (arabic ? `شيل من ${moment(a)} لحد ${moment(b)}` : `cut out ${moment(a)} to ${moment(b)}`);
  const cuts: string[] = [];
  if (from - p.start >= 0.3) cuts.push(cut(p.start, from));
  if (p.end - to >= 0.3) cuts.push(cut(to, p.end));
  return cuts.length && to - from >= 0.5 ? cuts.join(arabic ? " و" : " and ") : null;
}

/** The blocks of a row as they are drawn: none past the end of the film, and no splinter of a tenth of a second nobody can pick. */
export const shown = <T extends { start: number; end: number }>(items: readonly T[], total: number): T[] =>
  items.map((b) => (b.end > total ? { ...b, end: total } : b)).filter((b) => b.end - b.start >= 0.1);

/** What is said in a shot: the caption lines that are mostly inside it, in their order. */
export function saidIn(shot: { start: number; end: number }, captions: readonly Omit<Part, "layer">[]): Part[] {
  return captions.filter((c) => {
    const middle = (c.start + c.end) / 2;
    return middle >= shot.start && middle < shot.end;
  }).map((c) => ({ layer: "captions", ...c }));
}

/** An edge of a shot pulled to another moment: inside the shot, half a second of it always stays. */
export function pulled(p: Part, edge: "start" | "end", to: number, now: { from: number; to: number }): { from: number; to: number } {
  const t = Math.min(p.end, Math.max(p.start, Math.round(to * 10) / 10));
  return edge === "start" ? { ...now, from: Math.max(p.start, Math.min(t, now.to - 0.5)) } : { ...now, to: Math.min(p.end, Math.max(t, now.from + 0.5)) };
}

/** Heights (0 to 1) for `bars` strokes across a film, out of levels at a steady rate. */
export function strokes(levels: ArrayLike<number>, bars: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < bars; k++) {
    let most = 0;
    const end = Math.max(Math.floor((k * levels.length) / bars) + 1, Math.floor(((k + 1) * levels.length) / bars));
    for (let i = Math.floor((k * levels.length) / bars); i < end && i < levels.length; i++) most = Math.max(most, levels[i]);
    out.push(most);
  }
  return out;
}

/** "Make it blue", said about a block: with the block's name and time in it. A time that is there already stays. */
export function about(p: Part, words: string, arabic = false): string {
  const asks = /[?؟]\s*$/.exec(words)?.[0].trim() ?? "";
  const said = words.trim().replace(/[.!?؟\s]+$/, "");
  if (!said || /\d:\d\d/.test(said)) return said + asks;
  if (arabic || /[\u0620-\u06ff]/.test(said)) return `${said} عند ${middle(p)}${asks}`;
  const noun = NOUN[p.layer] ?? "this";
  const named = said.replace(/\b(?:this|that) (?:shot|clip|scene|part|graphic|picture|caption|one)\b|\b(?:it|this|that)\b/i, noun);
  return `${named} at ${middle(p)}${asks}`;
}

/** A caption's word put right. */
export const respell = (wrong: string, right: string, arabic = false) => (arabic ? `اكتب ${right.trim()} بدل ${wrong.trim()}` : `Replace ${wrong.trim()} with ${right.trim()}`);
