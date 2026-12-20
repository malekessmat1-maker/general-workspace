import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { GenesisError } from "@/lib/genesis/client";
import { genesisFor } from "@/lib/genesis/manage";

/** A preview or export video of the customer's Genesis project, streamed through Era. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string; name: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const client = genesisFor(account);
  if (!client) return jsonError(404, "Not found.");
  const { id, name } = await ctx.params;
  try {
    const res = await client.media(id, name);
    return new Response(res.body, {
      headers: { "Content-Type": "video/mp4", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (e) {
    const status = e instanceof GenesisError && [400, 404].includes(e.status) ? e.status : 502;
    return jsonError(status, status === 502 ? "The editor is not reachable right now." : "Not found.");
  }
}
