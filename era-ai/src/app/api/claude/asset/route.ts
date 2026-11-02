import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";

/** An AI image Era made for one of the customer's plans (results/<their id>/generated/…), for the chat's player. */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!key.startsWith(`results/${account.id}/generated/`) || key.includes("..")) return jsonError(404, "Not found.");
  const stored = await openStoredFile(key);
  if (!stored) return jsonError(404, "That image is no longer stored.");
  return new Response(stored.stream, { headers: { "Content-Type": stored.contentType, "Cache-Control": "private, max-age=86400" } });
}
