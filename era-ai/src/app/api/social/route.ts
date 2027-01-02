import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError } from "@/lib/http";
import { PLATFORM_DEFS } from "@/lib/social/platforms";
import { listSocial, offered } from "@/lib/social/server";

/** The platforms on offer (only those Era's apps are registered with), the customer's connections and recent posts. */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const platforms = onConvex() ? offered() : [];
  const defs = platforms.map((p) => {
    const d = PLATFORM_DEFS[p];
    return { id: p, name: d.name, can: d.can, purpose: d.purpose, privacy: d.privacy, manualDownload: d.manualDownload };
  });
  if (!platforms.length) return NextResponse.json({ platforms: [], accounts: [], posts: [] }, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const { accounts, posts } = await listSocial(account.id);
    return NextResponse.json({ platforms: defs, accounts: accounts.filter((a) => platforms.includes(a.platform)), posts }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError(503, "Connected accounts are unavailable right now.");
  }
}
