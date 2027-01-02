import { getAccount } from "@/lib/account";
import { epochFeaturesFor } from "@/lib/epoch/server";
import { createSupabaseGenStore } from "@/lib/epoch/store";
import { requirePlanFeature } from "@/lib/plan-access";
import { rateLimit } from "@/lib/rate-limit";
import { getStorage } from "@/lib/storage";
import { voiceoverKey } from "@/lib/studio/media";
import { serverRpc } from "@/lib/supabase/server";
import { detectLanguage } from "@/lib/voice/language";
import { epochVoiceover, libraryVoiceId } from "@/lib/voice/epoch-voiceover";
import { createVoiceoverHandler } from "@/lib/voice/voiceover-handler";

export const runtime = "nodejs";

/**
 * A voiceover from a script in Era's own voice engine (designed library voices, delivery styles, any length, real
 * word times for captions). Plan-gated, needs the customer's Epoch "voice" feature, rate limited per customer and
 * billed like speech in the voice routes: see lib/voice/voiceover-handler.ts.
 */
const handler = createVoiceoverHandler({
  planGate: () => requirePlanFeature("voice"),
  account: async () => {
    const a = await getAccount();
    return a ? { id: a.id, isAdmin: a.isAdmin, unlimited: a.unlimited } : null;
  },
  features: epochFeaturesFor,
  rateLimit,
  store: createSupabaseGenStore(serverRpc),
  voiceover: (userId, r) => epochVoiceover(userId, r),
  voiceId: libraryVoiceId,
  detectLanguage,
  storage: () => {
    const s = getStorage();
    return s ? { put: (key: string, bytes: Uint8Array, contentType: string) => s.put(key, bytes, contentType) } : null;
  },
  storageKey: (userId, voice, salt) => voiceoverKey(userId, voice, salt, "wav"),
});

export async function POST(req: Request) {
  try {
    return await handler(req);
  } catch (error) {
    console.error("[generate-voiceover]", error instanceof Error ? error.message : error);
    return Response.json({ error: "The voiceover couldn't be made right now. Please try again in a moment." }, { status: 500 });
  }
}
