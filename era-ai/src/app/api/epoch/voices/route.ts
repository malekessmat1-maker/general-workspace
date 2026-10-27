import { withEpoch } from "@/lib/epoch/server";

export const maxDuration = 120;

/** Your cloned voices (feature `voice`). */
export const GET = withEpoch((r) => r.listVoices);
/** Step 2: the consent recording (raw audio body, X-Voice-Challenge), streamed to Epoch; the voice is created. */
export const POST = withEpoch((r) => r.createVoice);
