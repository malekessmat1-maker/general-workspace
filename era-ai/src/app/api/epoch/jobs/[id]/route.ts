import { withEpoch } from "@/lib/epoch/server";

/** One of your Epoch jobs; asks Epoch only when no webhook has updated it for a while (polling fallback). */
export const GET = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/jobs/[id]">) => r.getJob(req, (await ctx.params).id));
