/**
 * A scene from a script the customer types, one line per speech: "Name: what they say". Names become the actors
 * (up to 6, in order of first line), stood side by side facing the middle; each line is said to the speaker who
 * spoke before (or next). Pure: the panel and the tests use the same reading.
 */
import type { AnimScene } from "./film.ts";

export type ScriptReading = { speakers: string[]; lines: { speaker: string; text: string }[]; problems: string[] };

const NAME = /^\s*([^:：\n]{1,40}?)\s*[:：]\s*(.+?)\s*$/;

export function readScript(text: string): ScriptReading {
  const speakers: string[] = [];
  const lines: ScriptReading["lines"] = [];
  const problems: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    const m = NAME.exec(raw);
    if (!m) { problems.push(`Line ${i + 1} has no speaker. Write it as “Name: what they say”.`); return; }
    const speaker = m[1].trim();
    const known = speakers.find((s) => s.toLowerCase() === speaker.toLowerCase());
    if (!known) {
      if (speakers.length >= 6) { problems.push(`A scene has up to 6 characters; “${speaker}” is one too many.`); return; }
      speakers.push(speaker);
    }
    lines.push({ speaker: known ?? speaker, text: m[2].slice(0, 600) });
  });
  if (lines.length > 60) problems.push("A scene has up to 60 lines.");
  return { speakers, lines: lines.slice(0, 60), problems };
}

const slug = (s: string, i: number) => `${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 30) || "actor"}-${i + 1}`;

/** The scene document for a read script: actors 1.1 m apart, turned 35° toward the middle. */
export function sceneFromScript(r: ScriptReading, o: { id: string; seconds: number; aspect: AnimScene["aspect"]; assetIds: Record<string, string> }): AnimScene {
  const ids = new Map(r.speakers.map((s, i) => [s, slug(s, i)]));
  const n = r.speakers.length;
  const actors = r.speakers.map((s, i) => {
    const x = Math.round((i - (n - 1) / 2) * 1.1 * 1000) / 1000;
    return { actorId: ids.get(s)!, assetId: o.assetIds[s] ?? "", x, z: 0, yawDeg: n > 1 ? (x < 0 ? 35 : x > 0 ? -35 : 0) : 0, heightM: 1.75, seated: false };
  });
  const lines = r.lines.map((l, i) => {
    const prev = [...r.lines.slice(0, i)].reverse().find((p) => p.speaker !== l.speaker);
    const next = r.lines.slice(i + 1).find((p) => p.speaker !== l.speaker);
    const to = prev ?? next;
    return { lineId: `l${i + 1}`, actorId: ids.get(l.speaker)!, ...(to ? { targetActorId: ids.get(to.speaker)! } : {}), text: l.text };
  });
  return { id: o.id, look: "2d", aspect: o.aspect, fps: 30, seconds: o.seconds, envId: "studio", outdoor: false, actors, lines };
}
