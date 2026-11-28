import { aiVideoRoutes } from "@/lib/premium/server";

/** Deletes the character and revokes its consent. */
export const DELETE = async (req: Request, ctx: RouteContext<"/api/premium/ai-video/characters/[id]">) => aiVideoRoutes().deleteCharacter(req, (await ctx.params).id);
