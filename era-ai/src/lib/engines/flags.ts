/**
 * Which of the engines ported from Rushes 7.3 (src/lib/engines/rushes) are switched on. Every one is off until the
 * owner turns it on: ERA_ENGINES is a comma list in the Worker's vars, e.g. "sixbus,director".
 *
 *   sixbus     renders master the soundtrack on Rushes' six buses, two-pass -14 LUFS / <= -1 dBTP after AAC
 *   director   weak briefs get a direction from the 552-edit brain before the planner sees them
 *   cuts       Rushes' silence rules: pauses over 0.5 s go, 20 ms kept before speech and 160 ms after, first word within 100 ms
 *   directives a brief's orders for exact moments ("at 0:04 …", "cut 0:12-0:15") reach the planner as a list to carry out
 *   preflight  Studio's plan answer carries the Smart Director's questions (the chat asks at most one)
 *   voicegate  Studio's plan answer carries the VoiceActivationResolver's decision
 *   qa         renders measure the finished file against the Stage B QA rules and report them
 *   calm       the planner's punch-ins keep Rushes' calm-camera rule (7 s apart, at most 112 %, a fifth of the cuts)
 *   arrange    one layer of captions: text pops that repeat the captions on screen word for word are left out
 *   safezones  captions and text keep inside Rushes' measured platform safe zones (ads, caption floor, mirrored for RTL)
 *   intents    the speech's beats (hook, statistic, list, comparison, punchline, CTA…) reach the planner with their treatment
 *   kit        the planner may draw the 76 motion templates (a short menu fitted to the brief; Latin-script speech only)
 *   depth      captions may be set behind the speaker (caption template "depth"; the renderer mattes the person, u2netp)
 *   faces      text pops and cards keep off faces: the renderer finds them in the cut (pico, on the CPU) and moves the text
 *
 * No server-only import, so tests and pure modules can use it.
 */
export const ENGINE_FLAGS = ["sixbus", "director", "preflight", "voicegate", "calm", "qa", "safezones", "arrange", "directives", "cuts", "intents", "kit", "faces", "depth"] as const;
export type EngineFlag = (typeof ENGINE_FLAGS)[number];

type Env = Record<string, string | undefined>;

export function enginesOn(env: Env = process.env): ReadonlySet<EngineFlag> {
  const raw = (env.ERA_ENGINES ?? "").toLowerCase();
  const asked = raw.split(/[\s,]+/).filter(Boolean);
  if (asked.includes("all")) return new Set(ENGINE_FLAGS);
  return new Set(ENGINE_FLAGS.filter((f) => asked.includes(f)));
}

export const engineOn = (flag: EngineFlag, env: Env = process.env): boolean => enginesOn(env).has(flag);
