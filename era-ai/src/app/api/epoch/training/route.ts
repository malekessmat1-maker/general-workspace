import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { EpochError, createEpochClient } from "@/lib/epoch/client";
import { EPOCH_TRAINING_TERMS } from "@/lib/epoch/planner";
import { epochConfig } from "@/lib/epoch/server";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

/**
 * The customer's choice to let Epoch learn from their own edits (off by default). Only edits Epoch drafted are
 * ever kept, and turning it off deletes what was kept. Claude's plans are never used for training.
 */
function client() {
  const cfg = epochConfig();
  return cfg ? createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 10_000 }) : null;
}

export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const c = client();
  if (!c) return NextResponse.json({ available: false, allowed: false });
  try {
    const t = await c.training(account.id);
    return NextResponse.json({ available: true, allowed: t.allowed, termsVersion: t.terms_version, currentTerms: EPOCH_TRAINING_TERMS },
                             { headers: { "Cache-Control": "private, no-store" } }); // prettier-ignore
  } catch {
    return NextResponse.json({ available: false, allowed: false });
  }
}

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = z.object({ allowed: z.boolean() }).safeParse(await readJson(req, 500));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Say on or off.");
  const c = client();
  if (!c) return jsonError(503, "This isn't available yet.");
  try {
    const r = await c.setTraining(account.id, parsed.data.allowed, EPOCH_TRAINING_TERMS);
    return NextResponse.json({ allowed: r.allowed, deleted: r.deleted });
  } catch (err) {
    return jsonError(err instanceof EpochError && err.status < 500 ? err.status : 503, "Your choice couldn't be saved. Try again in a moment.");
  }
}
