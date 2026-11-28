import { withMotion } from "@/lib/epoch/server";

/** `{ assetId }`: one of your voiceovers into scene n's slot. */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes/[n]/voiceover">) => { const p = await ctx.params; return r.sceneVoiceover(req, p.id, p.n); });
