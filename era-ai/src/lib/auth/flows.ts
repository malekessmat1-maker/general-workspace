import type { SupabaseClient } from "@supabase/supabase-js";
import { makeFunctionReference } from "convex/server";

/**
 * The browser's account actions on either backend (lib/backend.ts; NEXT_PUBLIC_ERA_BACKEND).
 *
 * Supabase (default): supabase-js auth and the two session RPCs, exactly as before.
 * Convex: Convex Auth's Password provider (sign-in / sign-up / codes go through the Next.js proxy at /api/auth, which
 * keeps the session in httpOnly cookies) and convex/account.ts for the profile, keys, password and sessions.
 *
 * Every method throws an Error whose message friendlyAuthError() turns into customer copy.
 * No React or browser globals at module level, so tests can drive both with fakes (the hook is in ./client.ts).
 */

export type SignInResult = "signedIn" | "needsCode";
export type SignUpResult = "signedIn" | "needsCode" | "exists";
export type CodeKind = "signup" | "recovery";

export type AuthClient = {
  backend: "supabase" | "convex";
  signIn(email: string, password: string): Promise<SignInResult>;
  signUp(email: string, password: string, name: string, redirectTo: string): Promise<SignUpResult>;
  /** Confirm the sign-up code, or (Supabase) open a recovery session with the reset code. */
  verifyCode(email: string, code: string, kind: CodeKind): Promise<void>;
  /** Send the code again. A sign-up code needs the password on Convex (it is re-sent by signing in). */
  resendCode(email: string, kind: CodeKind, password?: string): Promise<void>;
  sendReset(email: string): Promise<void>;
  /** Convex: the reset code and the new password go together (Supabase sets the password after verifyCode). */
  resetWithCode: ((email: string, code: string, newPassword: string) => Promise<void>) | null;
  /** The signed-in customer's new password (Settings, and the reset page on Supabase). */
  updatePassword(password: string): Promise<void>;
  signOutEverywhere(): Promise<void>;
  updateProfile(fullName: string): Promise<void>;
  revokeApiKey(id: string): Promise<void>;
};

export const ACCOUNT_FUNCTIONS = {
  updateProfile: makeFunctionReference<"mutation", { full_name: string | null }, null>("account:updateProfile"),
  revokeApiKey: makeFunctionReference<"mutation", { id: string }, boolean>("account:revokeApiKey"),
  changePassword: makeFunctionReference<"action", { password: string }, null>("account:changePassword"),
  signOutEverywhere: makeFunctionReference<"action", Record<string, never>, null>("account:signOutEverywhere"),
};

const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

export function supabaseAuthFlows(sb: () => SupabaseClient): AuthClient {
  const check = (r: { error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
  };
  return {
    backend: "supabase",
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email, password });
      if (error && /email not confirmed/i.test(error.message)) {
        // Unconfirmed account: send a fresh code and ask for it here.
        await sb().auth.resend({ type: "signup", email }).catch(() => undefined);
        return "needsCode";
      }
      if (error) throw new Error(error.message);
      return "signedIn";
    },
    async signUp(email, password, name, redirectTo) {
      const { data, error } = await sb().auth.signUp({ email, password, options: { data: { full_name: name || undefined }, emailRedirectTo: callback(redirectTo) } });
      if (error) throw new Error(error.message);
      // Supabase answers a sign-up for an existing account with a user that has no identities, and sends nothing.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return "exists";
      return data.session ? "signedIn" : "needsCode";
    },
    async verifyCode(email, token, kind) {
      check(await sb().auth.verifyOtp({ email, token, type: kind }));
    },
    async resendCode(email, kind) {
      check(kind === "signup" ? await sb().auth.resend({ type: "signup", email }) : await sb().auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") }));
    },
    async sendReset(email) {
      check(await sb().auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") }));
    },
    resetWithCode: null,
    async updatePassword(password) {
      check(await sb().auth.updateUser({ password }));
    },
    async signOutEverywhere() {
      await sb().auth.signOut({ scope: "global" });
    },
    async updateProfile(fullName) {
      check(await sb().rpc("update_profile", { p_full_name: fullName }));
    },
    async revokeApiKey(id) {
      await sb().rpc("revoke_api_key", { p_id: id });
    },
  };
}

/** The parts of Convex Auth's useAuthActions() and ConvexReactClient these flows use. */
export type ConvexAuthActions = {
  signIn(provider: string, params: Record<string, string>): Promise<{ signingIn: boolean }>;
  signOut(): Promise<void>;
};
export type ConvexCaller = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- typed by the function references above
  mutation(ref: any, args: any): Promise<unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action(ref: any, args: any): Promise<unknown>;
};

export function convexAuthFlows(
  actions: ConvexAuthActions | undefined,
  client: ConvexCaller | undefined,
  /** Throws for a password that may not be used (a known breach); sign-up and reset are checked on the /api/auth proxy. */
  checkNewPassword?: (password: string) => Promise<void>,
): AuthClient {
  const need = () => {
    if (!actions || !client) throw new Error("Accounts aren't connected in this environment yet.");
    return { actions, client };
  };
  return {
    backend: "convex",
    async signIn(email, password) {
      // An unconfirmed account gets a fresh code by email and signingIn: false.
      const r = await need().actions.signIn("password", { email, password, flow: "signIn" });
      return r.signingIn ? "signedIn" : "needsCode";
    },
    async signUp(email, password, name) {
      try {
        const r = await need().actions.signIn("password", { email, password, name, flow: "signUp" });
        return r.signingIn ? "signedIn" : "needsCode";
      } catch (err) {
        if (/AccountExists|already exists/.test((err as Error).message)) return "exists";
        throw err;
      }
    },
    async verifyCode(email, code, kind) {
      if (kind !== "signup") throw new Error("InvalidCode");
      const r = await need().actions.signIn("password", { email, code, flow: "email-verification" });
      if (!r.signingIn) throw new Error("InvalidCode");
    },
    async resendCode(email, kind, password) {
      if (kind === "recovery") {
        await need().actions.signIn("password", { email, flow: "reset" });
        return;
      }
      if (!password) throw new Error("Log in again to get a new code.");
      await need().actions.signIn("password", { email, password, flow: "signIn" });
    },
    async sendReset(email) {
      await need().actions.signIn("password", { email, flow: "reset" });
    },
    async resetWithCode(email, code, newPassword) {
      const r = await need().actions.signIn("password", { email, code, newPassword, flow: "reset-verification" });
      if (!r.signingIn) throw new Error("InvalidCode");
    },
    async updatePassword(password) {
      const { client } = need();
      await checkNewPassword?.(password);
      await client.action(ACCOUNT_FUNCTIONS.changePassword, { password });
    },
    async signOutEverywhere() {
      const { actions, client } = need();
      await client.action(ACCOUNT_FUNCTIONS.signOutEverywhere, {}).catch(() => undefined);
      await actions.signOut().catch(() => undefined);
    },
    async updateProfile(fullName) {
      await need().client.mutation(ACCOUNT_FUNCTIONS.updateProfile, { full_name: fullName });
    },
    async revokeApiKey(id) {
      await need().client.mutation(ACCOUNT_FUNCTIONS.revokeApiKey, { id });
    },
  };
}

/** Customer copy for an auth failure from either backend. */
export function friendlyAuthError(message: string): string {
  // The backend reports hosting limits in raw terms; visitors only need to know it is temporary.
  if (/exceed_|restricted|spend cap/i.test(message)) return "Accounts are temporarily unavailable. Please try again soon.";
  if (/invalid login credentials|InvalidCredentials|InvalidSecret|InvalidAccountId/i.test(message)) return "That email and password don’t match. Try again or reset your password.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first — enter the code we emailed you.";
  if (/already registered|AccountExists/i.test(message)) return "That email already has an account. Log in instead.";
  if (/rate limit|TooManyAttempts|TooManyFailedAttempts/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  if (/InvalidCode/.test(message)) return "That code is wrong or has expired. Check the latest email, or send a new code.";
  if (/WeakPassword/.test(message)) return "Use at least 8 characters for your password.";
  if (/PwnedPassword/.test(message)) return "That password has shown up in a data breach, so it isn’t safe. Please choose a different one.";
  if (/NotSignedIn/.test(message)) return "Log in again to change this.";
  // Convex wraps unexpected failures ("[CONVEX A(auth:signIn)] [Request ID: …] Server Error"): don't show that.
  if (/\[CONVEX |\[Request ID:|Server Error/.test(message)) return "Something went wrong. Please try again.";
  return message;
}
