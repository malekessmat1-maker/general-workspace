/**
 * Which Era Box driver runs render and transcription jobs (no server-only imports, so tests can use it).
 *
 *   ERA_BOX_DRIVER=modal    Modal: one container per job, started through the era-box web endpoint
 *                           (ERA_BOX_MODAL_URL + ERA_BOX_SECRET). The primary set-up (Era on Cloudflare Workers).
 *   ERA_BOX_DRIVER=docker   the box runner on a private Docker network (ERA_BOX_URL + ERA_BOX_SECRET): a VPS.
 *   ERA_BOX_DRIVER=vercel   Vercel Sandbox microVMs (the original set-up).
 *   unset                   vercel on Vercel; else modal when ERA_BOX_MODAL_URL is set; else docker when
 *                           ERA_BOX_URL is set; else vercel.
 */

export type BoxDriverName = "vercel" | "docker" | "modal";
type Env = Record<string, string | undefined>;

export function boxDriverName(env: Env = process.env): BoxDriverName {
  const set = env.ERA_BOX_DRIVER?.trim().toLowerCase();
  if (set === "vercel" || set === "docker" || set === "modal") return set;
  if (set) throw new Error(`ERA_BOX_DRIVER must be "modal", "docker" or "vercel" (got "${set.slice(0, 20)}")`);
  if (env.VERCEL) return "vercel";
  if (env.ERA_BOX_MODAL_URL) return "modal";
  return env.ERA_BOX_URL ? "docker" : "vercel";
}

export type RemoteBoxSettings = { url: string; secret: string; callbackBase: string | null };

function remote(env: Env, urlVar: "ERA_BOX_URL" | "ERA_BOX_MODAL_URL", example: string): RemoteBoxSettings | { error: string } {
  const url = env[urlVar]?.trim().replace(/\/+$/, "");
  const secret = env.ERA_BOX_SECRET ?? "";
  if (!url) return { error: `${urlVar} is not set` };
  if (!/^https?:\/\/[^/\s]+$/.test(url)) return { error: `${urlVar} must be an http(s) origin, e.g. ${example}` };
  if (secret.length < 32) return { error: "ERA_BOX_SECRET must be at least 32 characters" };
  const callbackBase = env.ERA_BOX_CALLBACK_BASE?.trim().replace(/\/+$/, "") || null;
  if (callbackBase && !/^https?:\/\/[^\s]+$/.test(callbackBase)) return { error: "ERA_BOX_CALLBACK_BASE must be an http(s) URL" };
  return { url, secret, callbackBase };
}

/** The Docker runner's address and shared secret, or why they can't be used. */
export const dockerBoxSettings = (env: Env = process.env) => remote(env, "ERA_BOX_URL", "http://era-box-runner:8080");

/** The Modal endpoint's address and shared secret, or why they can't be used. */
export const modalBoxSettings = (env: Env = process.env) => remote(env, "ERA_BOX_MODAL_URL", "https://<workspace>--era-box-api.modal.run");

/** Why a driver's output upload can't work with this environment, or null (pure; see storage/s3.ts for the R2/S3 variables). */
export function boxUploadUnavailable(driver: BoxDriverName, env: Env = process.env): string | null {
  if (driver === "vercel") return env.BLOB_READ_WRITE_TOKEN ? null : "Rendering needs Vercel Blob (BLOB_READ_WRITE_TOKEN), which isn't connected here.";
  const s = driver === "modal" ? modalBoxSettings(env) : dockerBoxSettings(env);
  if ("error" in s) return `Rendering on Era Box isn't configured: ${s.error}.`;
  const r2 = Boolean(env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET && (env.R2_ACCOUNT_ID || env.R2_ENDPOINT));
  const s3 = Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
  return r2 || s3 ? null : "Rendering on Era Box needs R2 (R2_*) or S3 (S3_*) storage for the finished videos.";
}
