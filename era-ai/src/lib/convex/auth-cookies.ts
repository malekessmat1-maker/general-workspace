/**
 * Convex Auth's session cookies (@convex-dev/auth/nextjs/server/cookies.js): `__convexAuthJWT`,
 * `__convexAuthRefreshToken`, `__convexAuthOAuthVerifier`, with the `__Host-` prefix except on localhost. Used to end
 * the session from a route handler (POST /auth/signout), where Convex Auth has no helper.
 */
export function isLocalHost(host: string): boolean {
  return /(localhost|127\.0\.0\.1):\d+/.test(host) || host === "localhost" || host === "127.0.0.1";
}

export function convexAuthCookieNames(host: string): string[] {
  const prefix = isLocalHost(host) ? "" : "__Host-";
  return ["__convexAuthJWT", "__convexAuthRefreshToken", "__convexAuthOAuthVerifier"].map((n) => prefix + n);
}

/** Options that overwrite (expire) one of those cookies. */
export function expiredCookie(host: string) {
  return { path: "/", httpOnly: true, sameSite: "lax" as const, secure: !isLocalHost(host), expires: new Date(0) };
}
