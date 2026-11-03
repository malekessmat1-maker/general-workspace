import { z } from "zod";
import { rowId } from "./ids.ts";
import type { Edit } from "./timeline.ts";

/** A timeline edit as saved to the account ("Save in projects"). Validated on the way in. */
const time = z.number().min(0).max(4 * 3600);
export const editSchema = z.object({
  clips: z.array(z.object({ id: z.string().max(40), in: time, out: time })).min(1).max(500).refine((c) => c.every((x) => x.out > x.in), "Every clip must end after it starts."),
  texts: z.array(z.object({ id: z.string().max(40), text: z.string().max(120), start: time, end: time, position: z.enum(["top", "middle", "bottom"]) })).max(200),
}) satisfies z.ZodType<Edit>;

/** Which video of a project the edit was made on: the team's delivery, or a generated version. */
export const editSource = z.union([z.literal("delivery"), rowId()]);

export const savedEditBody = z.object({ source: editSource, edit: editSchema });

export type SavedEdit = { edit: Edit; savedAt: string };
