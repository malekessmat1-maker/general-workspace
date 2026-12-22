/**
 * Who may reach Epoch Studio (/epoch-studio and /api/epoch-studio/*), kept apart from lib/epoch-studio.ts (server-only)
 * so it can be tested. EPOCH-9 P0-5:
 *
 *   1. A signed-in user, always, whatever ERA_EPOCH_STUDIO says: the page sends a visitor to /login, the API answers
 *      401. Checked first, so a stray ERA_EPOCH_STUDIO=1 can never open it to the public.
 *   2. Then the off-switch: ERA_EPOCH_STUDIO=1, not a deployed build, and Epoch configured. "Deployed" is checked at
 *      run time as well as from the environment, because ERA_TARGET=cloudflare is only set while building
 *      (package.json cf:build) and isn't there when the Worker runs: on Cloudflare Workers the runtime itself says
 *      so (navigator.userAgent === "Cloudflare-Workers", and OpenNext's request context is present).
 */

type Env = Record<string, string | undefined>;

/** OpenNext's Cloudflare request context lives on globalThis under this symbol (@opennextjs/cloudflare). */
const OPENNEXT_CF_CONTEXT = Symbol.for("__cloudflare-context__");

/** True when this code runs inside the Cloudflare Workers runtime (deployed Era), whatever the env says. */
export function onCloudflareRuntime(g: { navigator?: { userAgent?: string } } & Record<PropertyKey, unknown> = globalThis as never): boolean {
  if (g.navigator?.userAgent === "Cloudflare-Workers") return true;
  return g[OPENNEXT_CF_CONTEXT] !== undefined;
}

/** A deployed build (Vercel or Cloudflare, at build or run time). */
export function deployedBuild(env: Env, onCloudflare: boolean): boolean {
  return Boolean(env.VERCEL || env.ERA_TARGET === "cloudflare" || env.CF_PAGES || env.CF_WORKER || onCloudflare);
}

export function studioSwitchOn(env: Env, onCloudflare: boolean): boolean {
  if (env.ERA_EPOCH_STUDIO !== "1") return false;
  if (deployedBuild(env, onCloudflare)) return false;
  return Boolean(env.EPOCH_API_URL?.trim() && env.EPOCH_SERVICE_TOKEN?.trim());
}

export type StudioAccess = "login" | "not_found" | "ok";

/** What a request gets: sign in first, then the off-switch (a signed-in user on a closed studio sees 404). */
export function studioAccess(signedIn: boolean, env: Env, onCloudflare: boolean): StudioAccess {
  if (!signedIn) return "login";
  return studioSwitchOn(env, onCloudflare) ? "ok" : "not_found";
}
