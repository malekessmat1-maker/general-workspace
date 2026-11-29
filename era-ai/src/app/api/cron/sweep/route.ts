import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingSweep } from "@/lib/billing/server";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { cronAuthorized } from "@/lib/cron-auth";
import { sameOrigin } from "@/lib/http";
import { getBoxLauncher } from "@/lib/box";
import { storageFor } from "@/lib/storage";
import { renderRpc } from "@/lib/render/server";
import { renderNotInstalled, sweepRenders } from "@/lib/render/supabase-store";

export const maxDuration = 300;

/**
 * Background check (Vercel Cron). GET is bearer-only (Cron's own secret).
 *
 * SECURITY (part-A finding 5): GET used to also accept a signed-in admin's session cookie, which Lax
 * cookies still send on a plain top-level cross-site navigation (`<a href>`, an auto-submitting form,
 * an attacker page an admin is lured to open) — a CSRF trigger needing no token. POST requires
 * `sameOrigin`, which a cross-site navigation can't satisfy (no custom method, and any cross-site
 * fetch/form POST carries a mismatching Origin header), so admins now trigger this from the app itself
 * with POST, never GET.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return runSweep();
}

export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return runSweep();
}

async function runSweep() {
  const out: Record<string, unknown> = {};
  let failed = false;
  try {
    out.billing = await billingSweep();
  } catch (err) {
    console.error("[cron/sweep] billing failed:", (err as Error).message);
    failed = true;
  }
  try {
    const claude = getClaudeService();
    out.claude = claude ? { started: (await claude.runQueued(5)).map((j) => ({ id: j.id, status: j.status })) } : { skipped: "claude off" };
  } catch (err) {
    if (notInstalled(err)) out.claude = { skipped: "claude tables not installed" };
    else {
      console.error("[cron/sweep] claude failed:", (err as Error).message);
      failed = true;
    }
  }
  try {
    const swept = await sweepRenders(renderRpc);
    const keys = swept.expired.flatMap((e) => (e.key ? [e.key] : []));
    // Renders live in Vercel Blob (vercel driver) or R2/S3 (docker driver): ask every backend that may hold them.
    if (keys.length) await Promise.all(storageFor().map((d) => d.remove(keys).catch((err) => console.error(`[cron/sweep] ${d.name} delete failed:`, (err as Error).message))));
    const box = getBoxLauncher();
    await Promise.all(swept.stuck.map((s) => box.stop(s.sandbox)));
    out.renders = { expired: swept.expired.length, deleted: keys.length, stuck: swept.stuck.length };
  } catch (err) {
    if (renderNotInstalled(err)) out.renders = { skipped: "render tables not installed" };
    else {
      console.error("[cron/sweep] renders failed:", (err as Error).message);
      failed = true;
    }
  }
  return NextResponse.json(failed ? { ...out, error: "Sweep failed" } : out, { status: failed ? 500 : 200 });
}
