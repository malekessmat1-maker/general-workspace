import { withMotion } from "@/lib/epoch/server";

export const maxDuration = 60;
/** A still as a moving shot with a camera move (feature `camera`). */
export const POST = withMotion((r) => r.animateImage);
