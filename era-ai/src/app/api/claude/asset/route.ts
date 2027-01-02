import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";
import { isOwnClipKey, isOwnVoiceoverKey } from "@/lib/studio/media";

/**
 * Media Era made for one of the customer's plans, for the chat's player: AI images (results/<their id>/generated/…),
 * AI clips (…/shots/…) and voiceovers (…/voiceovers/…). Only the customer's own.
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const generated = key.startsWith(`results/${account.id}/generated/`) && !key.includes("..");
  if (!generated && !isOwnClipKey(key, account.id) && !isOwnVoiceoverKey(key, account.id)) return jsonError(404, "Not found.");
  const stored = await openStoredFile(key);
  if (!stored) return jsonError(404, "That file is no longer stored.");
  return new Response(stored.stream, { headers: { "Content-Type": stored.contentType, "Cache-Control": "private, max-age=86400" } });
}
