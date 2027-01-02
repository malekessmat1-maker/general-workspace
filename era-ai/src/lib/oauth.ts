import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * Minimal OAuth 2.1 authorisation server for the MCP endpoint, so apps like
 * Claude and ChatGPT can connect with a "Sign in with Era" screen:
 * dynamic client registration (RFC 7591), authorisation code + PKCE (S256),
 * and metadata (RFC 8414 / RFC 9728). It is stateless: client ids and codes
 * are HMAC-signed blobs; the access token issued is an ordinary Era API key,
 * so customers can see and revoke it in Settings → API & integrations.
 */

const b64 = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function sign(secret: string, purpose: string, payload: object): string {
  const body = b64(JSON.stringify(payload));
  const mac = b64(
    createHmac("sha256", secret).update(`${purpose}:${body}`).digest(),
  );
  return `${body}.${mac}`;
}

function verify<T>(secret: string, purpose: string, token: string): T | null {
  if (!secret || typeof token !== "string" || token.length > 4000) return null;
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = createHmac("sha256", secret)
    .update(`${purpose}:${body}`)
    .digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString()) as T;
  } catch {
    return null;
  }
}

/** Desktop apps' own URL schemes (RFC 8252 private-use schemes) we accept for sign-in callbacks. */
const APP_SCHEMES = new Set([
  "cursor:",
  "vscode:",
  "vscode-insiders:",
  "windsurf:",
  "claude:",
  "raycast:",
  "zed:",
]);
const NEVER = new Set([
  "javascript:",
  "data:",
  "file:",
  "blob:",
  "about:",
  "ftp:",
  "ws:",
  "wss:",
  "mailto:",
  "tel:",
  "chrome:",
  "intent:",
]);

/**
 * Redirect URIs we accept: https anywhere, http on the local machine (desktop apps, RFC 8252 loopback), and desktop
 * apps' own schemes (cursor://…, vscode://…, or a reverse-domain scheme such as com.example.app:/callback).
 */
export function validRedirectUri(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 500) return false;
  try {
    const u = new URL(uri);
    if (u.hash || u.username || u.password) return false;
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:")
      return (
        u.hostname === "localhost" ||
        u.hostname === "127.0.0.1" ||
        u.hostname === "[::1]"
      );
    if (NEVER.has(u.protocol)) return false;
    return (
      APP_SCHEMES.has(u.protocol) ||
      /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+:$/.test(u.protocol)
    );
  } catch {
    return false;
  }
}

export type OAuthClient = {
  n: string;
  r: string[];
  a: "none" | "client_secret_post" | "client_secret_basic";
  t: number;
};

export type RegisteredClient = {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  grant_types: string[];
  response_types: string[];
  token_endpoint_auth_method: OAuthClient["a"];
  client_id_issued_at: number;
  client_secret?: string;
  client_secret_expires_at?: number;
};

export function registerClient(
  secret: string,
  input: {
    client_name?: unknown;
    redirect_uris?: unknown;
    token_endpoint_auth_method?: unknown;
  },
  now = Date.now(),
): { error: "invalid_redirect_uri" } | { client: RegisteredClient } {
  const uris = Array.isArray(input.redirect_uris) ? input.redirect_uris : [];
  if (!uris.length || uris.length > 10 || !uris.every(validRedirectUri))
    return { error: "invalid_redirect_uri" as const };
  const name =
    typeof input.client_name === "string" && input.client_name.trim()
      ? input.client_name.trim().slice(0, 60)
      : "Connected app";
  const method = input.token_endpoint_auth_method;
  const auth: OAuthClient["a"] =
    method === "client_secret_post" || method === "client_secret_basic"
      ? method
      : "none";
  const clientId =
    "era_c_" +
    sign(secret, "client", {
      n: name,
      r: uris,
      a: auth,
      t: Math.floor(now / 1000),
    } satisfies OAuthClient);
  return {
    client: {
      client_id: clientId,
      client_name: name,
      redirect_uris: uris as string[],
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: auth,
      client_id_issued_at: Math.floor(now / 1000),
      ...(auth !== "none"
        ? {
            client_secret: clientSecret(secret, clientId),
            client_secret_expires_at: 0,
          }
        : {}),
    },
  };
}

export function readClient(
  secret: string,
  clientId: unknown,
): OAuthClient | null {
  if (typeof clientId !== "string" || !clientId.startsWith("era_c_"))
    return null;
  return verify<OAuthClient>(secret, "client", clientId.slice(6));
}

export function clientSecret(secret: string, clientId: string): string {
  return b64(
    createHmac("sha256", secret).update(`client-secret:${clientId}`).digest(),
  );
}

export function checkClientSecret(
  secret: string,
  clientId: string,
  given: string | null | undefined,
): boolean {
  if (!given) return false;
  const a = Buffer.from(given),
    b = Buffer.from(clientSecret(secret, clientId));
  return a.length === b.length && timingSafeEqual(a, b);
}

type Code = {
  u: string;
  c: string;
  r: string;
  cc: string;
  e: number;
  n: string;
};
const CODE_TTL_S = 300;

export function issueCode(
  secret: string,
  d: {
    userId: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
  },
  now = Date.now(),
): string {
  return sign(secret, "code", {
    u: d.userId,
    c: d.clientId,
    r: d.redirectUri,
    cc: d.codeChallenge,
    e: Math.floor(now / 1000) + CODE_TTL_S,
    n: b64(randomBytes(12)),
  } satisfies Code);
}

/** Checks a code against the client, redirect URI and PKCE verifier. Returns the user id and a one-time nonce. */
export function redeemCode(
  secret: string,
  code: unknown,
  d: { clientId: string; redirectUri: string; codeVerifier: unknown },
  now = Date.now(),
): { userId: string; nonce: string } | null {
  if (typeof code !== "string") return null;
  const c = verify<Code>(secret, "code", code);
  if (
    !c ||
    c.e < Math.floor(now / 1000) ||
    c.c !== d.clientId ||
    c.r !== d.redirectUri
  )
    return null;
  if (
    typeof d.codeVerifier !== "string" ||
    !/^[A-Za-z0-9\-._~]{43,128}$/.test(d.codeVerifier)
  )
    return null;
  if (b64(createHash("sha256").update(d.codeVerifier).digest()) !== c.cc)
    return null;
  return { userId: c.u, nonce: c.n };
}

export const validChallenge = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_-]{43}$/.test(v);

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: [
      "none",
      "client_secret_post",
      "client_secret_basic",
    ],
    scopes_supported: ["videos"],
    service_documentation: `${origin}/developers`,
    authorization_response_iss_parameter_supported: true,
  };
}

export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    scopes_supported: ["videos"],
    bearer_methods_supported: ["header"],
    resource_name: "Era AI",
    resource_documentation: `${origin}/developers`,
  };
}
