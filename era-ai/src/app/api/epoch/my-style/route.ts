import { withEpoch } from "@/lib/epoch/server";

/** The creator's learned style: progress, what was learned and the sliders (feature `editing`). */
export const GET = withEpoch((r) => r.getMyStyle);
/** `{ keys }`: learn it from 1-20 of their finished videos (uploaded first via /api/uploads). */
export const POST = withEpoch((r) => r.learnMyStyle);
/** The sliders: `{ pace, caption_size, zooms, music_db, sfx }`. */
export const PATCH = withEpoch((r) => r.tweakMyStyle);
/** Forget it. */
export const DELETE = withEpoch((r) => r.deleteMyStyle);
