import { aiVideoRoutes } from "@/lib/premium/server";

export const maxDuration = 60;
/** A video of the character: a premium shot, charged and refunded like one. */
export const POST = async (req: Request, ctx: RouteContext<"/api/premium/ai-video/characters/[id]/shots">) => aiVideoRoutes().characterShot(req, (await ctx.params).id);
