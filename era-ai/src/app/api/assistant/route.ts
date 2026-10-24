import { NextResponse } from "next/server";
import { z } from "zod";
import { answer } from "@/lib/assistant";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";

const bodySchema = z.object({ message: z.string().trim().min(1).max(20_000), hasProject: z.boolean().optional() });

/** VIVI's free answers: questions about Era are answered here; edit requests are routed back to the planner. */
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
  return NextResponse.json(answer(parsed.data.message, parsed.data.hasProject ?? false));
}
