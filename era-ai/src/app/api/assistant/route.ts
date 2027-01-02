import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { FALLBACK_TEXT, answer } from "@/lib/assistant";
import { answerFromFacts, type JobFacts } from "@/lib/assistant/facts";
import { llmAnswer, scrubVendors } from "@/lib/assistant/llm";
import { llmDeps, loadFacts } from "@/lib/assistant/load";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(20_000),
  /** The chat's export (or any job in it): questions about "my edit" are answered from its facts. */
  jobId: z.string().trim().max(100).optional().nullable(),
  /** Where the ask box is ("chat", "editor", …); a page with a project counts as one. */
  page: z.string().trim().max(40).optional(),
  hasProject: z.boolean().optional(),
  /** Footage is attached in the box (no edit yet): an unclear message gets a "Make this edit" button. */
  hasFootage: z.boolean().optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4_000) })).max(12).optional(),
});

/**
 * VIVI's free answers. Every message comes here first, from every ask box. A question is always answered (from the
 * customer's own job facts, Era's FAQ, or — when switched on and within today's budget — Era's free model); only a
 * clear edit order comes back as intent "edit" / "revise", which the chat then plans. Nothing here charges credits.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "assistant", 40);
  if (limited) return limited;
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 100_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Type a message.");
  const { message, jobId, page, history } = parsed.data;
  const hasProject = Boolean(jobId) || parsed.data.hasProject === true || page === "editor";

  let facts: JobFacts | null = null;
  if (jobId) {
    const account = await getAccount().catch(() => null);
    if (account) facts = await loadFacts(account.id, jobId);
  }
  const grounded = answerFromFacts(message, facts);
  const reply = answer(message, hasProject, grounded, { hasFootage: parsed.data.hasFootage === true });
  if (reply.intent === "answer" && !grounded && reply.text === FALLBACK_TEXT) {
    const llm = await llmAnswer(message, facts, history?.slice(-6) ?? [], llmDeps());
    if (llm) reply.text = llm;
  }
  reply.text = scrubVendors(reply.text);
  return NextResponse.json(reply, { headers: { "Cache-Control": "private, no-store" } });
}
