import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, sameOrigin } from "@/lib/http";
import { revoke } from "@/lib/social/oauth";
import { PLATFORM_DEFS, isPlatform } from "@/lib/social/platforms";
import { credsFor, deleteAccount, tokensFor } from "@/lib/social/server";

/** Disconnects: revokes Era's access at the platform (where it allows that), then forgets the tokens. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/social/[platform]">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { platform } = await ctx.params;
  if (!isPlatform(platform)) return jsonError(404, "Not found.");
  let revoked = false;
  try {
    const t = await tokensFor(account.id, platform).catch(() => null);
    const creds = credsFor(platform);
    if (t && creds) revoked = await revoke(platform, creds, t.tokens);
  } finally {
    await deleteAccount(account.id, platform);
  }
  return NextResponse.json({
    ok: true,
    revoked,
    note: revoked || !PLATFORM_DEFS[platform].revokeUrl ? null : `Disconnected. To be sure, also remove Era in your ${PLATFORM_DEFS[platform].name} account's connected apps.`,
  });
}
