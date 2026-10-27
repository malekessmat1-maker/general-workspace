import { withEpoch } from "@/lib/epoch/server";

/** Dub one of your VIVI edits into another language in your own voice (features `dub`, `lipsync`). */
export const POST = withEpoch((r) => r.dub);
