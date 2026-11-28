import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { fail, nowIso, oS, ownerKey, S, userByRef } from "../lib/util";

/**
 * AI characters and their consent (src/lib/premium/characters.ts builds and checks them; this stores them). Every call
 * is scoped to the customer it names (the Next.js server passes the signed-in customer's id through the token-gated
 * gateway, as for premium shots): another customer's character reads as null and can't be deleted.
 *
 * The rules are checked again here, so a bad caller can't store what the app would refuse: pictures must be the
 * customer's own stored images; any picture means a real person, whose consent must say an adult agreed and carry the
 * statement's and every picture's SHA-256 (and, for someone else, the release's). Deleting revokes the consent and keeps
 * the row (with deleted_at / revoked_at) as the audit trail.
 */

type Character = Doc<"ai_characters">;
const HEX = /^[0-9a-f]{64}$/;
const MAX_REFERENCES = 4;
const MAX_LIVE = 100;

const consentArg = v.object({
  id: S,
  subject: v.union(v.literal("me"), v.literal("someone_else")),
  subjectName: S,
  adult: v.boolean(),
  statementVersion: S,
  statementSha256: S,
  attestationKey: v.union(S, v.null()),
  attestationSha256: v.union(S, v.null()),
  referenceSha256: v.array(S),
  createdAt: S,
});

const characterArg = v.object({
  name: S,
  description: S,
  kind: v.union(v.literal("fictional"), v.literal("real_person")),
  references: v.array(v.object({ key: S, sha256: S })),
  consent: v.union(consentArg, v.null()),
});

/** The shape src/lib/premium/characters.ts uses (camelCase), with the owner's uuid. */
function toApp(c: Character, userRef: string) {
  return {
    id: c._id,
    userId: userRef,
    name: c.name,
    description: c.description,
    kind: c.kind,
    references: c.references,
    consent: c.consent
      ? {
          id: c.consent.id, subject: c.consent.subject, subjectName: c.consent.subject_name, adult: true as const, statementVersion: c.consent.statement_version,
          statementSha256: c.consent.statement_sha256, attestationKey: c.consent.attestation_key, attestationSha256: c.consent.attestation_sha256,
          referenceSha256: c.consent.reference_sha256, createdAt: c.consent.created_at, revokedAt: c.consent.revoked_at,
        } // prettier-ignore
      : null,
    createdAt: c.created_at,
    deletedAt: c.deleted_at,
  };
}

const ownKey = (key: string, own: string) =>
  key.length <= 400 && !key.includes("..") && (key.startsWith(`uploads/${own}/`) || key.startsWith(`results/${own}/`)) && /^[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$/i.test(key);

/** The customer's own live character, or null (also for a malformed id or another customer's). */
async function owned(ctx: QueryCtx | MutationCtx, userRef: string, id: string): Promise<{ user: Doc<"users">; c: Character } | null> {
  const user = await userByRef(ctx, userRef);
  const cid = ctx.db.normalizeId("ai_characters", id) as Id<"ai_characters"> | null;
  if (!user || !cid) return null;
  const c = await ctx.db.get(cid);
  return c && c.user_id === user._id && c.deleted_at === null ? { user, c } : null;
}

export const server_character_create = internalMutation({
  args: { p_user_id: S, p_character: characterArg },
  handler: async (ctx, a) => {
    const user = await userByRef(ctx, a.p_user_id);
    if (!user) fail("user not found", "P0002");
    const c = a.p_character;
    const name = c.name.trim();
    if (!name || name.length > 60 || c.description.length > 600) fail("invalid character", "22023");
    if (c.references.length > MAX_REFERENCES) fail("invalid character", "22023");
    const own = ownerKey(user!);
    for (const r of c.references) if (!ownKey(r.key, own) || !HEX.test(r.sha256)) fail("invalid reference", "22023");
    // any picture is a real face (the app can't check), and a real face needs an adult's recorded consent
    const real = c.references.length > 0;
    if (real !== (c.kind === "real_person")) fail("invalid kind", "22023");
    if (real) {
      const k = c.consent;
      if (!k || k.adult !== true) fail("consent required", "22023");
      const name = k!.subjectName.trim();
      if (!name || name.length > 80 || !k!.id || k!.id.length > 80 || !k!.statementVersion || !HEX.test(k!.statementSha256)) fail("invalid consent", "22023");
      const refs = c.references.map((r) => r.sha256);
      if (k!.referenceSha256.length !== refs.length || k!.referenceSha256.some((h, i) => h !== refs[i])) fail("invalid consent", "22023");
      if (k!.subject === "someone_else") {
        if (!k!.attestationKey || !ownKey(k!.attestationKey, own) || !k!.attestationSha256 || !HEX.test(k!.attestationSha256)) fail("release required", "22023");
      } else if (k!.attestationKey !== null || k!.attestationSha256 !== null) fail("invalid consent", "22023");
    } else if (c.consent !== null) fail("invalid consent", "22023");
    const live = await ctx.db.query("ai_characters").withIndex("by_user_created", (q) => q.eq("user_id", user!._id)).take(MAX_LIVE * 4);
    if (live.filter((x) => x.deleted_at === null).length >= MAX_LIVE) fail("too many characters", "22023");
    const now = nowIso();
    const k = c.consent;
    const id = await ctx.db.insert("ai_characters", {
      user_id: user!._id, name, description: c.description.trim(), kind: c.kind, references: c.references,
      consent: k
        ? { id: k.id, subject: k.subject, subject_name: k.subjectName.trim(), adult: true, statement_version: k.statementVersion, statement_sha256: k.statementSha256,
            attestation_key: k.attestationKey, attestation_sha256: k.attestationSha256, reference_sha256: k.referenceSha256, created_at: k.createdAt, revoked_at: null }
        : null,
      created_at: now, deleted_at: null,
    }); // prettier-ignore
    return toApp((await ctx.db.get(id))!, a.p_user_id);
  },
});

export const server_character_get = internalQuery({
  args: { p_user_id: S, p_id: S },
  handler: async (ctx, a) => {
    const o = await owned(ctx, a.p_user_id, a.p_id);
    return o ? toApp(o.c, a.p_user_id) : null;
  },
});

export const server_character_list = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const user = await userByRef(ctx, a.p_user_id);
    if (!user) return [];
    const rows = await ctx.db.query("ai_characters").withIndex("by_user_created", (q) => q.eq("user_id", user._id)).order("desc").take(MAX_LIVE * 4);
    return rows.filter((c) => c.deleted_at === null).slice(0, MAX_LIVE).map((c) => toApp(c, a.p_user_id));
  },
});

/** Deletes the character and revokes its consent (same time). False when it isn't this customer's live character. */
export const server_character_revoke = internalMutation({
  args: { p_user_id: S, p_id: S, p_at: oS },
  handler: async (ctx, a) => {
    const o = await owned(ctx, a.p_user_id, a.p_id);
    if (!o) return false;
    const at = a.p_at && !Number.isNaN(Date.parse(a.p_at)) ? a.p_at : nowIso();
    await ctx.db.patch("ai_characters", o.c._id, { deleted_at: at, consent: o.c.consent ? { ...o.c.consent, revoked_at: at } : null });
    return true;
  },
});
