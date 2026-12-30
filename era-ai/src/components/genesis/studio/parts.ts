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

/** What can be done with a block. Only what the engine can do is offered. */
export function wishes(p: Part): Wish[] {
  const why: Wish = { id: "why", label: "Why is this here?", request: `Why is ${NOUN[p.layer] ?? "this"} at ${middle(p)} like this?`, asks: true };
  switch (p.layer) {
    case "cut":
      return [why, { id: "boost", label: "Make it stronger", request: `Make the shot at ${middle(p)} stronger` }, { id: "remove", label: "Cut it out", request: `Remove the shot at ${middle(p)}` }];
    case "visuals":
      return [
        why,
        { id: "higher", label: "Higher", request: `Move the graphic higher at ${middle(p)}` },
        { id: "lower", label: "Lower", request: `Move the graphic lower at ${middle(p)}` },
        { id: "remove", label: "Take it out", request: `Remove the graphic at ${middle(p)}` },
      ];
    case "camera":
      return [why, { id: "remove", label: "No zoom here", request: `No zoom from ${moment(p.start)} to ${moment(p.end)}` }];
    case "title":
      return [why, { id: "remove", label: "Take it out", request: "Remove the title" }];
    case "music":
      return [{ id: "quieter", label: "Quieter", request: "Make the music quieter" }, { id: "louder", label: "Louder", request: "Make the music louder" }, { id: "remove", label: "Take it out", request: "Remove the music" }];
    case "captions":
      return [why, { id: "remove", label: "Cut these words out", request: `Cut out ${moment(p.start)} to ${moment(p.end)}` }];
    default:
      return [why];
  }
}

/** Shorter at its beginning or its end, as a cut. Null: nothing is taken off. */
export function trim(p: Part, from: number, to: number): string | null {
  const cuts: string[] = [];
  if (from - p.start >= 0.3) cuts.push(`cut out ${moment(p.start)} to ${moment(from)}`);
  if (p.end - to >= 0.3) cuts.push(`cut out ${moment(to)} to ${moment(p.end)}`);
  return cuts.length && to - from >= 0.5 ? cuts.join(" and ") : null;
}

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
export function about(p: Part, words: string): string {
  const asks = /[?؟]\s*$/.exec(words)?.[0].trim() ?? "";
  const said = words.trim().replace(/[.!?؟\s]+$/, "");
  if (!said || /\d:\d\d/.test(said)) return said + asks;
  if (/[\u0620-\u06ff]/.test(said)) return `${said} عند ${middle(p)}${asks}`;
  const noun = NOUN[p.layer] ?? "this";
  const named = said.replace(/\b(?:this|that) (?:shot|clip|scene|part|graphic|picture|caption|one)\b|\b(?:it|this|that)\b/i, noun);
  return `${named} at ${middle(p)}${asks}`;
}

/** A caption's word put right. */
export const respell = (wrong: string, right: string) => `Replace ${wrong.trim()} with ${right.trim()}`;
