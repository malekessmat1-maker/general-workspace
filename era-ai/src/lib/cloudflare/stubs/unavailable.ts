/** Shared by the Cloudflare build stubs (see README.md next to this file). */
export function unavailable(what: string): never {
  throw new Error(`${what} isn't available in the Cloudflare build of Era`);
}
