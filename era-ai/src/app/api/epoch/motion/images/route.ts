import { withMotion } from "@/lib/epoch/server";

export const maxDuration = 60;
/** A still (raw PNG, JPEG or WebP body) sent to Era's engine for Animate a photo or Sketch to video. */
export const POST = withMotion((r) => r.uploadImage);
