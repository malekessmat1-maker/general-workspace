import "server-only";
import { postTikTok, postYouTube, startInstagramReel, type PostInput, type PostResult } from "./api";
import { PLATFORM_DEFS, type Platform } from "./platforms";
import { renderSource, tokensFor } from "./server";

/** Sends one finished render to a connected account now. Throws a customer-readable message on failure. */
export async function publishNow(userId: string, p: Platform, renderId: string, input: PostInput): Promise<PostResult> {
  const d = PLATFORM_DEFS[p];
  if (!d.can.post) throw new Error(`${d.name} doesn't let apps post videos.`);
  const t = await tokensFor(userId, p);
  if (!t) throw new Error(`Connect ${d.name} first.`);
  const src = await renderSource(userId, renderId);
  if (!src) throw new Error("This video has expired. Render it again from the chat, then post it.");
  if (p === "youtube") return postYouTube(t.tokens.access, src, input);
  if (p === "tiktok") return postTikTok(t.tokens.access, src, input);
  return startInstagramReel(t.tokens.access, t.account.account_id, src, input);
}
