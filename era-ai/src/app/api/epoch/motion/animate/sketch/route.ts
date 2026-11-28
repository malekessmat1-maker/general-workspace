import { withMotion } from "@/lib/epoch/server";

export const maxDuration = 60;
/** A drawing drawn on, stroke by stroke (feature `sketch`). */
export const POST = withMotion((r) => r.animateSketch);
