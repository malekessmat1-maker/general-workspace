import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { maybeAutoRefill } from "@/lib/auto-refill";
import { getLook, looks, resolveLookId } from "@/content/looks";
import { getMotionStyle, motionStyleIds } from "@/content/motionLibrary";
import { durationsFor, getOutput, outputCredits, REVISION_CREDITS } from "@/lib/credits";
import { notifyOps } from "@/lib/notify";
import { getVideoService } from "./config";
import { checkReferences, clientRequestIdSchema, referenceSchema } from "./requests";
import type { RequestOutcome } from "./service";
import type { JobOptions } from "./types";

/**
 * One way to start a video, shared by the website (chat and composer), the
 * REST API and the MCP server, so pricing and checks can't drift apart.
 */

const lookIds = looks.map((l) => l.id) as [string, ...string[]];
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Optional customisation: colours, look and motion style. Everything here is optional. */
export const styleSchema = z
  .object({
    colors: z.object({ primary: hex, secondary: hex.optional(), accent: hex.optional() }).optional(),
    motionStyleId: z.enum(motionStyleIds).optional(),
  })
  .optional();

export const startSchema = z.object({
  clientRequestId: clientRequestIdSchema,
  output: z.enum(["motion", "graphic"]).default("motion"),
  prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  durationSeconds: z.number().int().optional(),
  lookId: z.preprocess(resolveLookId, z.enum(lookIds).nullable().optional()),
  visuals: z.enum(["graphics", "mixed"]).optional(),
  narration: z.boolean().optional(),
  music: z.boolean().optional(),
  style: styleSchema,
  references: z.array(referenceSchema).max(20).default([]),
});
export type StartInput = z.infer<typeof startSchema>;

export type StartResult = RequestOutcome | { ok: false; status: number; code: string; message: string };

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

/** Documented brand_settings only: colours plus a plain-words visual style. */
export function brandFor(d: Pick<StartInput, "lookId" | "style">): JobOptions["brand"] | undefined {
  const look = getLook(d.lookId);
  const motion = getMotionStyle(d.style?.motionStyleId);
  const visual = [look ? `${look.name}: ${look.vibe}` : null, motion ? `Motion style: ${motion.name} — ${motion.vibe}` : null].filter(Boolean).join(" ");
  const c = d.style?.colors;
  const brand = {
    ...(c?.primary ? { primaryColor: c.primary.toUpperCase() } : {}),
    ...(c?.secondary ? { secondaryColor: c.secondary.toUpperCase() } : {}),
    ...(c?.accent ? { accentColor: c.accent.toUpperCase() } : {}),
    ...(visual ? { visualStyle: visual.slice(0, 600) } : {}),
  };
  return Object.keys(brand).length ? brand : undefined;
}

export async function startVideo(user: { id: string; email?: string | null }, d: StartInput): Promise<StartResult> {
  const service = getVideoService();
  if (!service) return { ok: false, status: 503, code: "provider_off", message: "Instant generation isn't switched on yet." };
  if (!service.accepting("generate")) return { ok: false, status: 503, code: "spending_path_disabled", message: "Instant generation is paused. Nothing was charged." };
  const allowed = durationsFor(d.output);
  const duration = d.durationSeconds ?? allowed[0];
  if (!allowed.includes(duration)) return { ok: false, status: 400, code: "invalid_duration", message: `Choose a supported length: ${allowed.join(", ")} seconds.` };
  const refs = await checkReferences(user.id, d.references);
  if (!refs.ok) return { ok: false, status: refs.status, code: "invalid_reference", message: refs.message };

  const credits = outputCredits(d.output, duration);
  const title = `${getOutput(d.output).prefix} · ${d.prompt.replace(/\s+/g, " ").slice(0, 70)}`.slice(0, 140);
  const multiScene = d.output === "motion";
  const brand = brandFor(d);
  const outcome = await service.request({
    userId: user.id,
    projectRef: projectRef(),
    clientRequestId: d.clientRequestId,
    prompt: d.prompt,
    title,
    credits,
    references: refs.refs,
    options: {
      output: d.output,
      aspect: d.aspect,
      durationSeconds: duration,
      ...(multiScene ? { visuals: d.visuals, narration: d.narration, music: d.music } : {}),
      ...(brand ? { brand } : {}),
    },
  });
  if (outcome.ok && !outcome.duplicate) {
    await notifyOps(`New generated video ${outcome.job.projectRef}`, `${user.email ?? user.id}\n${title}\n\n${credits} credits`, outcome.job.projectRef);
  }
  if (outcome.ok && !outcome.duplicate) after(() => maybeAutoRefill(user.id).then(() => undefined));
  return outcome;
}

export const reviseSchema = z.object({
  clientRequestId: clientRequestIdSchema,
  prompt: z.string().trim().min(3, "Describe the change in a few words.").max(2000),
  references: z.array(referenceSchema).max(20).default([]),
});

/** Next version of a finished video. `parentJobId` must belong to the user (checked by the service). */
export async function reviseVideo(userId: string, parentJobId: string, d: z.infer<typeof reviseSchema>, title: string): Promise<StartResult> {
  const service = getVideoService();
  if (!service) return { ok: false, status: 503, code: "provider_off", message: "Edits aren't switched on yet." };
  if (!service.accepting("revise")) return { ok: false, status: 503, code: "spending_path_disabled", message: "Edits are paused. Nothing was charged." };
  const refs = await checkReferences(userId, d.references);
  if (!refs.ok) return { ok: false, status: refs.status, code: "invalid_reference", message: refs.message };
  const outcome = await service.revise({ userId, parentJobId, prompt: d.prompt, references: refs.refs, credits: REVISION_CREDITS, clientRequestId: d.clientRequestId, title });
  if (outcome.ok && !outcome.duplicate) after(() => maybeAutoRefill(userId).then(() => undefined));
  return outcome;
}
