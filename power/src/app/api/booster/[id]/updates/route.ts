import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { addProgressUpdate, progressSnapshot } from "@/lib/server/booster";

/** Staff only: a message to the client (optionally with a link — a video, a Drive folder), shown live in their BOOSTER. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, project } = await boosterProject((await ctx.params).id, { staffOnly: true });
  const { message, link } = z
    .object({
      message: z.string().trim().min(1, "Write a message").max(1000),
      link: z.string().trim().max(1000).url("That link doesn't look right").refine((u) => /^https?:\/\//i.test(u), "Links must start with http:// or https://").optional().or(z.literal("")),
    })
    .parse(await req.json());
  await addProgressUpdate(project.id, message, user.id, link || null);
  return NextResponse.json(await progressSnapshot(project.id));
});
