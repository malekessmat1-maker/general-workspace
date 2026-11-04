import { premiumRoutes } from "@/lib/premium/server";

// reading a finished shot copies its video into storage (up to 200 MB)
export const maxDuration = 300;

/** One of your premium AI video shots; asks for its progress when it has had no news for a while. */
export const GET = async (req: Request, ctx: RouteContext<"/api/premium/shots/[id]">) => premiumRoutes().get(req, (await ctx.params).id);
