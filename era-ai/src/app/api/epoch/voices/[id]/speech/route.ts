import { withEpoch } from "@/lib/epoch/server";

/** Text spoken in your own cloned voice (feature `voice`; charged in credits, refunded if it fails). */
export const POST = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/voices/[id]/speech">) => r.speech(req, (await ctx.params).id));
