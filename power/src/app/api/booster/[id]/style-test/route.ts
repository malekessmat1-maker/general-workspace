import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { resetStyleTest, submitStyleTest } from "@/lib/server/booster";

const Body = z.object({
  editingLevel: z.string().min(1).max(40),
  captions: z.string().min(1).max(40),
  motionGraphics: z.string().min(1).max(40),
  animations: z.boolean().nullable().optional(),
  referenceMode: z.enum(["images", "links"]),
  referenceLinks: z.array(z.string().max(500)).max(20).default([]),
  sfx: z.boolean({ message: "Tell us whether you want sound effects" }),
  customNotes: z
    .object({ editing: z.string().max(1500), captions: z.string().max(1500), motion: z.string().max(1500), extra: z.string().max(1500) })
    .partial()
    .optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project, packageId } = await boosterProject((await ctx.params).id);
  await submitStyleTest(project.id, packageId, Body.parse(await req.json()));
  return NextResponse.json({ ok: true });
});

/** Staff: send the client back through the style test (uploads lock again). */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { project } = await boosterProject((await ctx.params).id, { staffOnly: true });
  await resetStyleTest(project.id);
  return NextResponse.json({ ok: true });
});
