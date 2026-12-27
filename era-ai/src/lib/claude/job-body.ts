import { z } from "zod";
import { EFFORT_TIERS, JOB_FOCUSES, JOB_KINDS, JOB_TYPES } from "./models.ts";
import { rowId } from "../ids.ts";
import { MAX_CLIPS, epochOptionsSchema } from "../epoch/editing.ts";
import { MAX_BROLL } from "./broll.ts";
import { referenceSchema } from "./reference.ts";

/** The body of POST /api/claude/jobs (checked against the customer's own files in the route). */
const frameSchema = z.string().max(500_000).refine(
  (s) => /^https:\/\/\S+$/i.test(s) || /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(s),
  { message: "Frames must be https URLs or base64 image data URLs." },
);

const attachmentSchema = z.object({
  kind: z.enum(["video", "photo", "sfx", "reference"]),
  key: z.string().max(300).optional(),
  url: z.string().max(600_000).optional(),
  name: z.string().max(255),
  role: z.enum(["use", "reference"]).optional(),
});

/** An uploaded video (from /api/uploads). */
const uploadSchema = z.object({ key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300), name: z.string().max(255).optional() });

export const bodySchema = z
  .object({
    kind: z.enum(JOB_KINDS).default("other"),
    type: z.enum(JOB_TYPES),
    parentJobId: rowId().optional(),
    /** May be empty only for a new edit of uploaded footage with a DNA on: the DNA is the brief ("just upload"). */
    prompt: z.string().trim().max(20_000).default(""),
    transcript: z.string().max(200_000).optional(),
    frames: z.array(frameSchema).max(24).optional(),
    effort: z.enum(EFFORT_TIERS).optional(),
    brollAllowed: z.boolean().optional(),
    sampleId: z.string().max(120).optional(),
    transitions: z.array(z.string().max(40)).max(10).optional(),
    sfxPack: z.string().max(120).optional(),
    attachments: z.array(attachmentSchema).max(12).optional(),
    allowDowngrade: z.boolean().optional(),
    /** Length of the footage or the video asked for, in seconds: long motion work runs on Opus. */
    durationSeconds: z.number().positive().max(36_000).optional(),
    /** Narrower than the motion style: captions, cuts or a reframe only (runs on Haiku). */
    focus: z.enum(JOB_FOCUSES).optional(),
    /** An uploaded video (from /api/uploads): transcribed in the job's sandbox, then edited. Exports only. */
    media: uploadSchema.optional(),
    /**
     * Several main clips of one shoot (2 to 20, in the order to join them; the first is `media`): edited into one
     * video. Without `media`, the first clip becomes it. Exports only.
     */
    clips: z.array(uploadSchema).min(2).max(MAX_CLIPS, { message: `Up to ${MAX_CLIPS} clips per edit.` }).optional(),
    /** With clips: "mine" keeps their order; "story" (the default) lets VIVI choose the order that tells the story. */
    clipOrder: z.enum(["mine", "story"]).optional(),
    /**
     * The customer's own b-roll (uploaded videos, up to 10): cutaways the plan may use, laid over the edit muted.
     * Goes with an edit of uploaded footage (an export with `media`, or a revision of one).
     */
    broll: z
      .array(uploadSchema.extend({ duration: z.number().positive().max(36_000).optional() }))
      .max(MAX_BROLL, { message: `Up to ${MAX_BROLL} b-roll videos per edit.` })
      .optional(),
    /** A voiceover Era made from the same prompt (/api/generate-voiceover, saved): laid over the edit. Exports only. */
    voiceover: z.object({ key: z.string().max(300), text: z.string().trim().min(1).max(1_200), voice: z.string().max(40).optional() }).optional(),
    /** Era's engine's editing options (style library, music, caption placement, extra takes). Exports only. */
    epoch: epochOptionsSchema.optional(),
    /**
     * A style reference video (uploaded with purpose "reference_video"): Era's engine learns its style from the file
     * for this edit. Not folded into `frames`; kept for the chat's later changes.
     */
    reference: referenceSchema.optional(),
    /** How long the browser spent uploading the footage (ms), for the ops timings only. */
    uploadMs: z.number().nonnegative().max(86_400_000).optional(),
  })
  .refine((b) => (b.type === "revision") === Boolean(b.parentJobId), { message: "A revision needs parentJobId (and only a revision takes one)." })
  .refine((b) => !b.media || b.type === "export", { message: "Footage starts an export; revisions reuse its transcript." })
  .refine((b) => !b.clips || b.type === "export", { message: "Clips start an export; revisions reuse its transcript." })
  .refine((b) => !b.clips || !b.media || b.media.key === b.clips[0].key, { message: "The first clip is the main footage." })
  .refine((b) => !b.clips || new Set(b.clips.map((c) => c.key)).size === b.clips.length, { message: "Each clip can only be added once." })
  .refine((b) => !b.broll?.length || b.type !== "export" || Boolean(b.media || b.clips), { message: "B-roll goes with your main footage." })
  .refine((b) => !b.broll || new Set(b.broll.map((c) => c.key)).size === b.broll.length, { message: "Each b-roll video can only be added once." })
  .refine((b) => !b.broll?.some((r) => r.key === b.media?.key || b.clips?.some((c) => c.key === r.key)), { message: "A main clip can't also be b-roll." })
  .refine((b) => !b.voiceover || b.type === "export", { message: "A voiceover goes with a new edit." })
  .refine((b) => !b.epoch?.takes?.length || (b.type === "export" && Boolean(b.media)), { message: "Takes go with the main footage of a new edit." });

