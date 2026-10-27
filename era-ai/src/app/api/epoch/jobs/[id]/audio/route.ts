import { withEpoch } from "@/lib/epoch/server";

/** Redirects the owner to a fresh 15-minute link to their speech audio (feature `voice`); requested on play, never stored. */
export const GET = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/jobs/[id]/audio">) => r.audio(req, (await ctx.params).id));
