import { withEpoch } from "@/lib/epoch/server";

/** `{ url }`: a brand kit suggested from the creator's website, YouTube channel or TikTok (not saved until they save it). */
export const POST = withEpoch((r) => r.brandFromLink);
