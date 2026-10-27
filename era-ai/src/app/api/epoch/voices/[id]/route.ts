import { withEpoch } from "@/lib/epoch/server";

export const GET = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/voices/[id]">) => r.getVoice(req, (await ctx.params).id));
/** Deleting a voice withdraws consent; Epoch deletes its sample. */
export const DELETE = withEpoch((r) => async (req: Request, ctx: RouteContext<"/api/epoch/voices/[id]">) => r.deleteVoice(req, (await ctx.params).id));
