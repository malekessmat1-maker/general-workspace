import { getAccount } from "@/lib/account";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { genesisConfig } from "@/lib/genesis/config";
import { chatCall, relay } from "@/lib/genesis/claude/relay";
import { allow, forward } from "@/lib/genesis/gateway";
import { genesisFor } from "@/lib/genesis/manage";

export const runtime = "nodejs";
export const maxDuration = 300; // large uploads

/**
 * The editor pages' calls to Genesis for the signed-in customer; what may pass is listed in lib/genesis/gateway.ts.
 * Hidden (404) unless Genesis is on, or for admins in shadow mode.
 */
async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const cfg = genesisConfig();
  if (!cfg || !genesisFor(account, cfg)) return jsonError(404, "Not found.");
  if (req.method !== "GET" && !sameOrigin(req)) return jsonError(403, "Not allowed.");
  const ok = allow(req.method, (await ctx.params).path, new URL(req.url).searchParams);
  if (!ok) return jsonError(404, "Not found.");
  const limited = limit(req, `genesis-${ok.rule.bucket}`, ok.rule.perMinute, 60_000, account.id);
  if (limited) return limited;
  return chatCall(ok) ? relay(req, ok, cfg, account.id) : forward(req, ok, cfg, account.id);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
