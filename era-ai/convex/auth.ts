import { convexAuth, modifyAccountCredentials } from "@convex-dev/auth/server";
import { Email } from "@convex-dev/auth/providers/Email";
import { Password } from "@convex-dev/auth/providers/Password";
import bcrypt from "bcryptjs";
import { Scrypt } from "lucia";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalQuery, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { nowIso } from "./lib/util";

/**
 * Convex Auth replaces Supabase Auth (email + password, email confirmation codes, password reset codes; Era had no
 * OAuth sign-in providers). Accounts imported from Supabase keep their bcrypt hash (auth.users.encrypted_password):
 * `verifySecret` checks bcrypt for those, and the first successful sign-in re-hashes the password with Convex Auth's
 * default (Scrypt), so bcrypt hashes disappear as customers come back.
 */

export const isBcrypt = (hash: string) => /^\$2[abxy]\$\d{2}\$/.test(hash);

export const passwordCrypto = {
  async hashSecret(password: string) {
    return await new Scrypt().hash(password);
  },
  async verifySecret(password: string, hash: string) {
    // Synchronous on purpose: Convex Auth checks the secret inside a mutation, where timers (bcryptjs's async form) aren't allowed.
    if (isBcrypt(hash)) return bcrypt.compareSync(password, hash);
    return await new Scrypt().verify(hash, password);
  },
};

/** One-time codes by email (sign-up confirmation and password reset), sent through Resend like the app's other emails. */
function emailCode(id: string, subject: string, intro: string) {
  return Email({
    id,
    maxAge: 60 * 60,
    async generateVerificationToken() {
      const digits = crypto.getRandomValues(new Uint32Array(8));
      return Array.from(digits, (d) => String(d % 10)).join("");
    },
    async sendVerificationRequest({ identifier: to, token }: { identifier: string; token: string }) {
      const key = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM ?? "Era AI <notifications@era-ai.com>";
      if (!key) throw new Error("Email isn't configured (RESEND_API_KEY)");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text: `${intro}\n\n${token}\n\nThe code works for one hour.` }),
      });
      if (!res.ok) throw new Error(`Could not send the email (${res.status})`);
    },
  });
}

const password = Password({
  profile(params) {
    const email = String(params.email ?? "").trim().toLowerCase();
    const name = typeof params.name === "string" ? params.name.slice(0, 120) : undefined;
    return (name ? { email, name } : { email }) as { email: string } & Record<string, string>;
  },
  crypto: passwordCrypto,
  verify: emailCode("email-verify", "Confirm your Era AI email", "Your Era AI confirmation code:"),
  reset: emailCode("password-reset", "Reset your Era AI password", "Your Era AI password reset code:"),
});

// Re-hash an imported bcrypt password after it verified (the provider's own authorize does the check).
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the provider context type is Convex Auth's own
const options = (password as unknown as { options: { authorize: (params: Record<string, unknown>, ctx: any) => Promise<unknown> } }).options;
const authorize = options.authorize;
options.authorize = async (raw, ctx) => {
  // Emails are case-insensitive, as in Supabase Auth: every flow (sign-up, codes, reset) sees the lowercased address.
  const params = typeof raw.email === "string" ? { ...raw, email: raw.email.trim().toLowerCase() } : raw;
  const result = await authorize(params, ctx);
  if (params.flow === "signIn" && result && typeof params.password === "string") {
    const email = String(params.email ?? "");
    const secret: string | null = await ctx.runQuery(internal.auth.accountSecret, { email });
    if (secret && isBcrypt(secret)) await modifyAccountCredentials(ctx, { provider: "password", account: { id: email, secret: params.password } });
  }
  return result;
};

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [password],
  callbacks: {
    /** private.handle_new_user: the profile fields, and admin + unlimited once an address in admin_emails is confirmed. */
    async afterUserCreatedOrUpdated(genericCtx, { userId, existingUserId, profile }) {
      const ctx = genericCtx as unknown as MutationCtx;
      const id = userId as Id<"users">;
      const user = await ctx.db.get(id);
      if (!user) return;
      const patch: Record<string, unknown> = {};
      if (existingUserId === null) {
        Object.assign(patch, {
          full_name: typeof profile.name === "string" ? profile.name.slice(0, 120) : null, is_admin: false, unlimited: false, priority: false,
          // Every account has a uuid, like Supabase's: Stripe/PayPal/Kashier metadata, storage keys and the app's uuid checks use it.
          created_at: nowIso(), legacy_id: user.legacy_id ?? crypto.randomUUID(),
        });
      }
      const email = String(user.email ?? "").toLowerCase();
      if (user.emailVerificationTime !== undefined && email) {
        const admin = await ctx.db.query("admin_emails").withIndex("by_email", (q) => q.eq("email", email)).first();
        if (admin) Object.assign(patch, { is_admin: true, unlimited: true });
      }
      if (Object.keys(patch).length) await ctx.db.patch("users", id, patch);
    },
  },
});

export const accountSecret = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, a) => {
    const acct = await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", a.email)).unique();
    return acct?.secret ?? null;
  },
});
