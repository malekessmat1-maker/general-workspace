import { withEpoch } from "@/lib/epoch/server";

/** The saved brand kit's logo (owner only). */
export const GET = withEpoch((r) => r.logo);
/** A new logo: the image as the raw body (PNG, JPEG or WebP, up to 2 MB); answers `{ logoKey }`. */
export const POST = withEpoch((r) => r.uploadLogo);
