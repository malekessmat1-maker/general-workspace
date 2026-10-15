import { NextResponse } from "next/server";
import { z } from "zod";
import { getDrafts, getOrchestrator } from "@/lib/billing/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { serverRpc, currentUser } from "@/lib/supabase/server";

const bodySchema = z.discriminatedUnion("action", [
  // The reservation the customer was shown; Resume refuses if it has changed since.
  z.object({ action: z.literal("resume"), quote: z.object({ generation: z.number().int().min(0), export: z.number().int().min(0) }) }),
  z.object({ action: z.literal("discard") }),
]);

/**
 * Work that couldn't start (e.g. not enough allowance) is kept as a draft. It
 * starts only when its owner presses Resume after seeing the reservation it needs;
 * paying or renewing never starts it by itself.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/billing/drafts/[id]">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-draft", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid request.");
  const draft = (await getDrafts(user.id)).find((d) => d.id === id);
  if (!draft) return jsonError(404, "Not found.");

  if (body.data.action === "discard") {
    await serverRpc("server_billing_close_draft", { p_draft_id: id, p_user_id: user.id, p_status: "discarded", p_operation_id: null });
    return NextResponse.json({ ok: true });
  }

  const orchestrator = getOrchestrator();
  const kind = draft.kind as "generate" | "revise" | "render";
  const quote = orchestrator.quote(draft.provider, kind, draft.request);
  if (!quote.ok) return jsonError(503, "This kind of video can't be started right now. Nothing was charged.", { code: quote.code });
  if (quote.generation !== body.data.quote.generation || quote.export !== body.data.quote.export) {
    return jsonError(409, "The reservation needed has changed. Check the new amount and press Resume again.", { code: "quote_changed", quote: { generation: quote.generation, export: quote.export } });
  }
  const out = await orchestrator.start({ userId: user.id, clientRequestId: `resume-${id}`, projectRef: null, parentOperationId: null, kind, provider: draft.provider, request: draft.request });
  if (!out.ok) return jsonError(out.code === "insufficient_allowance" ? 402 : 409, "This can't start yet.", out);
  await serverRpc("server_billing_close_draft", { p_draft_id: id, p_user_id: user.id, p_status: "resumed", p_operation_id: out.operation.id });
  return NextResponse.json({ ok: true, operation: { id: out.operation.id, state: out.operation.state } });
}
