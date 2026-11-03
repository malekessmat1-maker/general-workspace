import { NextResponse } from "next/server";
import { OUTPUT_IDS, outputCreditsTenths, type Output } from "@/lib/credits";
import { displayCredits } from "@/lib/claude/credits";
import type { MotionTypeId } from "@/content/motion";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { createProject, projectInputSchema } from "@/lib/projects";
import { currentUser } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "projects", 8);
  if (limited) return limited;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to create a project.", { code: "auth_required" });

  let parsed;
  try {
    parsed = projectInputSchema.safeParse(await readJson(req, 64_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Some details need fixing.");

  const result = await createProject(user, parsed.data);
  if (!result.ok) {
    const { status, error, ...extra } = result;
    return jsonError(status, error, extra);
  }
  return NextResponse.json({ ref: result.ref, credits: result.credits, balance: result.balance }, { status: 201 });
}

/** Price preview for the composer (same maths the POST uses). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode");
  const requested = url.searchParams.get("output");
  const output: Output = (OUTPUT_IDS as readonly string[]).includes(requested ?? "") ? (requested as Output) : mode === "generate" ? "motion" : "director";
  const seconds = Number(url.searchParams.get("seconds") ?? 1); // accepted for older clients; length no longer changes the price
  // ?type=type1,type2 — any combination of motion types (or one, as before).
  const types = (url.searchParams.get("type") ?? "type1").split(",").filter((t): t is MotionTypeId => t === "type1" || t === "type2" || t === "type3");
  if (!Number.isFinite(seconds) || seconds <= 0) return jsonError(400, "seconds required");
  // Display credits (10 stored tenths = 40), as the composer shows them.
  const credits = displayCredits(outputCreditsTenths(output, types.length ? types : "type1"));
  return NextResponse.json({ credits });
}
