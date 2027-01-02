import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { SFX_SOUNDS, sfxUrl } from "@/lib/render/sfx";

/** The editor's sound library: every sound effect, with where the browser can play it (null while it isn't served). */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const base = process.env.ERA_SFX_LIBRARY === "off" ? "" : process.env.EPOCH_API_URL?.trim() ?? "";
  return NextResponse.json(
    { sfx: SFX_SOUNDS.map((s) => ({ ...s, url: base ? sfxUrl(base, s) : null })) },
    { headers: { "Cache-Control": "private, max-age=3600" } },
  );
}
