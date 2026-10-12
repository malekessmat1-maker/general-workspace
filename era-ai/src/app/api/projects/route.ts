import type { MotionTypeId } from "@/content/motion";
import { motionTypeIds, orderTypes } from "@/lib/brief";
import { NextResponse } from "next/server";
import { outputCredits, type Output } from "@/lib/credits";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { createProject, projectInputSchema } from "@/lib/projects";
import { getAccount } from "@/lib/account";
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

  // 4K is checked against the packs this account has bought (read through the user's own session).
  const account = parsed.data.resolution === "4k" ? await getAccount() : null;
  const result = await createProject({ ...user, maxResolution: account?.maxResolution }, parsed.data);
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
  const output: Output = requested === "motion" || requested === "director" || requested === "graphic" || requested === "cut" ? requested : mode === "generate" ? "motion" : "director";
  const seconds = Number(url.searchParams.get("seconds") ?? 0);
  // ?types=type1,type3 (or the older single ?type=type2).
  const raw = (url.searchParams.get("types") ?? url.searchParams.get("type") ?? "type1").split(",");
  const types = orderTypes(raw.filter((t): t is MotionTypeId => (motionTypeIds as readonly string[]).includes(t)));
  if (!Number.isFinite(seconds) || seconds <= 0) return jsonError(400, "seconds required");
  const credits = outputCredits(output, seconds, types.length ? types : ["type1"]);
  return NextResponse.json({ credits });
}
