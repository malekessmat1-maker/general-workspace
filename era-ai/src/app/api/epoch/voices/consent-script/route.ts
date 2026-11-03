import { withEpoch } from "@/lib/epoch/server";

/** Step 1 of cloning your voice: the script to read aloud (`?name=&language=`). Feature `voice`. */
export const GET = withEpoch((r) => r.consentScript);
