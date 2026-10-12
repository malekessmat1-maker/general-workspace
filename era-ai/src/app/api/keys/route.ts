import { NextResponse } from "next/server";
import { z } from "zod";
import { apiEntitled } from "@/lib/api-auth";
import { mcpEnabled, newApiKey } from "@/lib/api-keys";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";

/** Creates an API key for the MCP server. The full key is returned once and never stored. */
export async function POST(req: Request) {
  if (!mcpEnabled()) return jsonError(404, "Not found.");
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "keys", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.");
  if (!(await apiEntitled(user.id))) return jsonError(402, "API access is included with the Sequence pack and above, or unlock it once for $49.", { code: "api_access_required" });

  let name = "My key";
  try {
    name = z.object({ name: z.string().trim().min(1).max(60) }).parse(await readJson(req, 1000)).name;
  } catch {
    return jsonError(400, "Give the key a name (up to 60 characters).");
  }
  const { key, prefix, hash } = newApiKey();
  try {
    await serverRpc("server_create_api_key", { p_user_id: user.id, p_name: name, p_prefix: prefix, p_hash: hash });
  } catch {
    return jsonError(400, "Couldn't create the key. You can have up to 10 active keys.");
  }
  return NextResponse.json({ key, prefix });
}
