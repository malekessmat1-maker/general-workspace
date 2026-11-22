import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { EpochError, createEpochClient } from "@/lib/epoch/client";
import { EPOCH_TRAINING_TERMS } from "@/lib/epoch/planner";
import { epochConfig } from "@/lib/epoch/server";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { DEFAULT_ON_TERMS, defaultOnFor } from "@/lib/training/signals";
import { onConvex } from "@/lib/backend";
import { trainingLocked } from "@/lib/teams/server";

/**
 * The customer's choice to let Era's editing engine learn from their edits ("Help improve Era's editor"). It starts on
 * outside the EU/EEA, the UK and Switzerland, and off there until they turn it on; turning it off deletes what was kept.
 * Plans made by a hosted model are never used for training.
 */
function client() {
  const cfg = epochConfig();
  return cfg ? createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 10_000 }) : null;
}

export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const c = client();
  if (!c) return NextResponse.json({ available: false, allowed: false });
  try {
    let t = await c.training(account.id);
    const teamLocked = onConvex() ? await trainingLocked(account.id) : false;
    // No choice on record yet: it starts on where that's allowed (lib/training/signals.ts), so the switch shows the truth.
    // Never on for a member of a team that promises its footage is never used for training.
    if (teamLocked && t.allowed) {
      await c.setTraining(account.id, false, EPOCH_TRAINING_TERMS);
      t = { allowed: false, terms_version: EPOCH_TRAINING_TERMS };
    } else if (!teamLocked && t.terms_version === null && defaultOnFor(req.headers.get("cf-ipcountry"))) {
      await c.setTraining(account.id, true, DEFAULT_ON_TERMS);
      t = { allowed: true, terms_version: DEFAULT_ON_TERMS };
    }
    return NextResponse.json({ available: true, allowed: t.allowed, termsVersion: t.terms_version, currentTerms: EPOCH_TRAINING_TERMS, teamLocked },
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
  // A team that promises its footage is never used for training keeps every member's choice off.
  if (parsed.data.allowed && onConvex() && (await trainingLocked(account.id))) {
    return jsonError(409, "Your team has turned on “Your footage is never used to train models”, so this stays off.", { code: "team_locked" });
  }
  try {
    const r = await c.setTraining(account.id, parsed.data.allowed, EPOCH_TRAINING_TERMS);
    return NextResponse.json({ allowed: r.allowed, deleted: r.deleted });
  } catch (err) {
    return jsonError(err instanceof EpochError && err.status < 500 ? err.status : 503, "Your choice couldn't be saved. Try again in a moment.");
  }
}
