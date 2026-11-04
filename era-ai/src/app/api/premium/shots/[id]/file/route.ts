import { premiumRoutes } from "@/lib/premium/server";

export const maxDuration = 300;

/** The finished MP4 of one of your premium AI video shots, owner only, with Range support. `?download=1` saves it. */
export const GET = async (req: Request, ctx: RouteContext<"/api/premium/shots/[id]/file">) => premiumRoutes().file(req, (await ctx.params).id);
