import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { nowIso } from "./util";

/**
 * The owner's lifetime entitlement: Era work costs this one account no credits, without an end and without a reset.
 *
 * It hangs on the account's own document (never on an address, a role or anything a browser sends), so nobody gets it by
 * signing up again with the same address, and a deleted account loses it. It opens nothing else: no admin rights, nobody
 * else's data. Limits that protect real money or the service (the spend ceiling, a provider's daily limit, a frozen
 * account, jobs in flight, calls a minute) are not credits and hold for it as for everybody.
 */
type Ctx = QueryCtx | MutationCtx;

export async function ownerUnlimited(ctx: Ctx, user: Doc<"users"> | null | undefined): Promise<boolean> {
  if (!user || user.deleted_at || user.isAnonymous) return false;
  const e = await ctx.db.query("account_entitlements").withIndex("by_user", (q) => q.eq("user_id", user._id)).unique();
  return e !== null && e.kind === "owner_unlimited" && e.revoked_at === null;
}

/** Studio, voice, export and shot jobs: nothing for the owner, nor for the accounts an operator had set to unlimited before. */
export const paysNothing = async (ctx: Ctx, user: Doc<"users">) => Boolean(user.unlimited) || (await ownerUnlimited(ctx, user));

/** What this work would have cost a customer. The balance and its ledger are not touched: real usage stays visible, apart from them. */
export async function noteWaived(ctx: MutationCtx, user: Doc<"users">, feature: string, tenths: number, ref: string) {
  if (tenths > 0 && (await ownerUnlimited(ctx, user))) await ctx.db.insert("entitlement_usage", { user_id: user._id, feature, credits_tenths: tenths, ref, created_at: nowIso() });
}

export const waivedOperation = async (ctx: Ctx, userId: Id<"users">) => ownerUnlimited(ctx, await ctx.db.get(userId));
