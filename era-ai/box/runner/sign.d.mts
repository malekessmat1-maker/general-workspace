// Types for sign.mjs (used by the web app's tests; the runner itself is plain JavaScript).
export const SIGNATURE_HEADER: string;
export const TIMESTAMP_HEADER: string;
export const NONCE_HEADER: string;
export const MAX_SKEW_SECONDS: number;
export function sign(secret: string, method: string, path: string, timestamp: string, nonce: string, body: string | Uint8Array): string;
export function verifyRequest(
  secret: string, method: string, path: string, headers: Record<string, string | string[] | undefined>, body: string | Uint8Array,
  seen: Map<string, number> | null, now?: number,
): "missing" | "stale" | "bad-signature" | "replayed" | null;
