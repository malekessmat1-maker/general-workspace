import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { PLATFORM_DEFS, type Platform } from "./platforms.ts";

/**
 * OAuth for connected accounts: PKCE where the platform supports it, a state value bound to the customer and checked
 * on return, and the token exchanges / refreshes / revocations each platform documents. `fetch` is injectable so tests
 * run against mock providers. No server-only imports.
 */

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type Creds = { id: string; secret: string };
export type Tokens = { access: string; refresh: string | null; expiresAt: string | null; scopes: string[] };
export type Profile = { id: string; name: string; avatar: string | null; extra?: Record<string, string> };

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(48));
  return { verifier, challenge: b64url(createHash("sha256").update(verifier).digest()) };
}

/** What the state cookie carries between /connect and /callback (signed, 10 minutes). */
export type StatePayload = { s: string; p: Platform; u: string; v: string | null; r: string; t: number };

export function signState(payload: StatePayload, key: Buffer): string {
  const body = b64url(Buffer.from(JSON.stringify(payload)));
  return `${body}.${b64url(createHmac("sha256", key).update(body).digest())}`;
}

export function readState(cookie: string | undefined, key: Buffer, now = Date.now()): StatePayload | null {
  if (!cookie) return null;
  const [body, mac] = cookie.split(".");
  if (!body || !mac) return null;
  const want = b64url(createHmac("sha256", key).update(body).digest());
  const a = Buffer.from(mac);
  const b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as StatePayload;
    return now - p.t < 10 * 60_000 ? p : null;
  } catch {
    return null;
  }
}

/** Only same-site paths come back from the callback: anything else returns to settings. */
export function safeReturn(r: string | null | undefined): string {
  return r && /^\/[A-Za-z0-9/_\-?=&.#]*$/.test(r) && !r.startsWith("//") ? r.slice(0, 200) : "/settings#connected-accounts";
}

export function authorizeUrl(p: Platform, creds: Creds, redirect: string, state: string, challenge: string | null): string {
  const d = PLATFORM_DEFS[p];
  const q = new URLSearchParams({ [d.clientIdParam]: creds.id, redirect_uri: redirect, response_type: "code", state });
  if (d.scopes.length) q.set("scope", d.scopes.join(d.scopeSep));
  if (d.pkce && challenge) {
    q.set("code_challenge", challenge);
    q.set("code_challenge_method", "S256");
  }
  if (p === "youtube") {
    q.set("access_type", "offline");
    q.set("prompt", "consent");
    q.set("include_granted_scopes", "true");
  }
  if (p === "twitch") q.set("force_verify", "true");
  return `${d.authorizeUrl}?${q}`;
}

const expiry = (secs: unknown, now: number) => (typeof secs === "number" && secs > 0 ? new Date(now + secs * 1000).toISOString() : null);

async function json(res: Response, what: string): Promise<Record<string, unknown>> {
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    /* not JSON */
  }
  if (!res.ok || body.error) {
    const msg = (body.error_description ?? (body.error as { message?: string } | undefined)?.message ?? body.message ?? body.error ?? res.statusText) as string;
    throw new Error(`${what} failed (${res.status}): ${String(msg).slice(0, 200)}`);
  }
  return body;
}

const form = (o: Record<string, string>) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });

function readTokens(b: Record<string, unknown>, now: number, fallbackScopes: string[]): Tokens {
  const scope = b.scope;
  const scopes = Array.isArray(scope) ? scope.map(String) : typeof scope === "string" && scope ? scope.split(/[ ,]+/) : fallbackScopes;
  const access = String(b.access_token ?? "");
  if (!access) throw new Error("The platform didn't return an access token.");
  return { access, refresh: b.refresh_token ? String(b.refresh_token) : null, expiresAt: expiry(b.expires_in, now), scopes };
}

/** Swaps the code from the callback for tokens (Instagram: then for a 60-day token). */
export async function exchangeCode(p: Platform, creds: Creds, code: string, redirect: string, verifier: string | null, f: Fetch = fetch, now = Date.now()): Promise<Tokens> {
  const d = PLATFORM_DEFS[p];
  const base: Record<string, string> = { [d.clientIdParam]: creds.id, client_secret: creds.secret, code, grant_type: "authorization_code", redirect_uri: redirect };
  if (d.pkce && verifier) base.code_verifier = verifier;
  const b = await json(await f(d.tokenUrl, form(base)), `${d.name} sign-in`);
  if (p !== "instagram") return readTokens(b, now, d.scopes);
  // Instagram: the code gives a 1-hour token; swap it for a long-lived (60-day) one that refreshes itself.
  const short = String(b.access_token ?? "");
  const q = new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: creds.secret, access_token: short });
  const long = await json(await f(`https://graph.instagram.com/access_token?${q}`), "Instagram long-lived token");
  return { ...readTokens(long, now, d.scopes), refresh: null, scopes: Array.isArray(b.permissions) ? (b.permissions as string[]) : d.scopes };
}

/** A fresh access token (Instagram refreshes the long-lived token itself; the others use the refresh token). */
export async function refreshTokens(p: Platform, creds: Creds, t: Tokens, f: Fetch = fetch, now = Date.now()): Promise<Tokens> {
  const d = PLATFORM_DEFS[p];
  if (p === "instagram") {
    const q = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: t.access });
    const b = await json(await f(`https://graph.instagram.com/refresh_access_token?${q}`), "Instagram token refresh");
    return { ...readTokens(b, now, t.scopes), refresh: null };
  }
  if (!t.refresh) throw new Error(`Reconnect ${d.name}: its sign-in expired.`);
  const b = await json(
    await f(d.tokenUrl, form({ [d.clientIdParam]: creds.id, client_secret: creds.secret, grant_type: "refresh_token", refresh_token: t.refresh })),
    `${d.name} token refresh`,
  );
  const next = readTokens(b, now, t.scopes);
  return { ...next, refresh: next.refresh ?? t.refresh };
}

/** Whether to refresh before use: expired, or expiring within 2 minutes (Instagram: within 7 days of its 60). */
export function needsRefresh(p: Platform, t: Pick<Tokens, "expiresAt">, now = Date.now()): boolean {
  if (!t.expiresAt) return false;
  const left = Date.parse(t.expiresAt) - now;
  return p === "instagram" ? left < 7 * 86_400_000 : left < 120_000;
}

/** Revokes the token at the platform. Best effort: a failure here doesn't stop the disconnect. */
export async function revoke(p: Platform, creds: Creds, t: Tokens, f: Fetch = fetch): Promise<boolean> {
  const d = PLATFORM_DEFS[p];
  if (!d.revokeUrl) return false;
  const token = t.refresh ?? t.access;
  try {
    const body: Record<string, string> =
      p === "youtube" ? { token } : p === "tiktok" ? { client_key: creds.id, client_secret: creds.secret, token: t.access } : { client_id: creds.id, token: t.access };
    const res = await f(d.revokeUrl, form(body));
    return res.ok;
  } catch {
    return false;
  }
}

/** Who connected: the channel / account the token belongs to. */
export async function fetchProfile(p: Platform, creds: Creds, access: string, f: Fetch = fetch): Promise<Profile> {
  if (p === "youtube") {
    const b = await json(await f("https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&mine=true", { headers: { Authorization: `Bearer ${access}` } }), "YouTube channel");
    const ch = (b.items as { id: string; snippet?: { title?: string; thumbnails?: { default?: { url?: string } } }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] | undefined)?.[0];
    if (!ch) throw new Error("This Google account has no YouTube channel.");
    return { id: ch.id, name: ch.snippet?.title ?? "YouTube channel", avatar: ch.snippet?.thumbnails?.default?.url ?? null, extra: { uploads: ch.contentDetails?.relatedPlaylists?.uploads ?? "" } };
  }
  if (p === "tiktok") {
    const b = await json(await f("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url", { headers: { Authorization: `Bearer ${access}` } }), "TikTok profile");
    const u = (b.data as { user?: { open_id?: string; display_name?: string; avatar_url?: string } } | undefined)?.user;
    if (!u?.open_id) throw new Error("TikTok didn't return the account.");
    return { id: u.open_id, name: u.display_name ?? "TikTok", avatar: u.avatar_url ?? null };
  }
  if (p === "twitch") {
    const b = await json(await f("https://api.twitch.tv/helix/users", { headers: { Authorization: `Bearer ${access}`, "Client-Id": creds.id } }), "Twitch profile");
    const u = (b.data as { id: string; display_name?: string; profile_image_url?: string }[] | undefined)?.[0];
    if (!u) throw new Error("Twitch didn't return the account.");
    return { id: u.id, name: u.display_name ?? "Twitch", avatar: u.profile_image_url ?? null };
  }
  const b = await json(await f(`https://graph.instagram.com/me?fields=user_id,username,profile_picture_url&access_token=${encodeURIComponent(access)}`), "Instagram profile");
  if (!b.user_id && !b.id) throw new Error("Instagram didn't return the account.");
  return { id: String(b.user_id ?? b.id), name: String(b.username ?? "Instagram"), avatar: (b.profile_picture_url as string | undefined) ?? null };
}
