/**
 * Early-access gate. Built but OFF: it only turns on when EARLY_ACCESS_GATE=on is set in the
 * environment. When on, visitors must enter the access code on /early-access; a correct code sets
 * an httpOnly cookie holding a hash of the code (never the code itself), so changing the code
 * signs everyone out of the preview.
 */
export const EARLY_ACCESS_COOKIE = "era_access";

export const earlyAccessGateOn = () => process.env.EARLY_ACCESS_GATE === "on";

/** The code is set with EARLY_ACCESS_CODE; this default is what the team chose. Server-side only. */
export const earlyAccessCode = () => (process.env.EARLY_ACCESS_CODE || "Earlyaccesseraai").trim();

/** Codes are compared without regard to case or surrounding spaces. */
export const normaliseCode = (code: string) => code.trim().toLowerCase();

export async function accessToken(code: string): Promise<string> {
  const data = new TextEncoder().encode(`era-early-access:v1:${normaliseCode(code)}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Paths that stay reachable while the gate is on. */
export function gateExempt(pathname: string): boolean {
  return (
    pathname === "/early-access" ||
    pathname.startsWith("/legal/") ||
    pathname.startsWith("/auth/") ||
    pathname === "/support" ||
    /\.(?:png|jpe?g|webp|gif|svg|ico|mp4|webm|woff2?|txt|xml|json|webmanifest)$/.test(pathname)
  );
}
