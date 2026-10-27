import { withEpoch } from "@/lib/epoch/server";

/** Redirects the owner to a fresh signed link to the result (export MP4 or dub preview). */
export const GET = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/jobs/[id]/download">) => r.download(req, (await ctx.params).id));
