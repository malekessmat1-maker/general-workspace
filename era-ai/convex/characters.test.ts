import { describe, expect, test } from "vitest";
import { newUser, rpc, setup } from "./test.helpers";

const HEX = (c: string) => c.repeat(64);

/** A real-person character the app built (src/lib/premium/characters.ts), as the store sends it. */
const real = (user: string, o: Record<string, unknown> = {}) => ({
  name: "Sam", description: "Me in a red jacket", kind: "real_person",
  references: [{ key: `uploads/${user}/2026-11-28/a/me.png`, sha256: HEX("a") }],
  consent: {
    id: "cns-1", subject: "me", subjectName: "Sam Lee", adult: true, statementVersion: "era-character-consent-1", statementSha256: HEX("b"),
    attestationKey: null, attestationSha256: null, referenceSha256: [HEX("a")], createdAt: "2026-11-28T12:00:00.000Z",
  },
  ...o,
}); // prettier-ignore

describe("AI characters: stored per customer with their consent", () => {
  test("the consent and its hashes are stored; the owner reads it back", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const c = await call("server_character_create", { p_user_id: user, p_character: real(user) });
    expect(c).toMatchObject({ userId: user, kind: "real_person", name: "Sam", deletedAt: null });
    expect(c.consent).toMatchObject({ subject: "me", adult: true, statementSha256: HEX("b"), referenceSha256: [HEX("a")], revokedAt: null });
    expect(c.references).toEqual([{ key: `uploads/${user}/2026-11-28/a/me.png`, sha256: HEX("a") }]);
    expect(await call("server_character_get", { p_user_id: user, p_id: c.id })).toEqual(c);
    expect((await call("server_character_list", { p_user_id: user })).map((x: { id: string }) => x.id)).toEqual([c.id]);
    // a release for someone else is kept with its hash
    const other = await call("server_character_create", { p_user_id: user, p_character: real(user, {
      consent: { ...real(user).consent, subject: "someone_else", subjectName: "Ana Ruiz", attestationKey: `uploads/${user}/x/release.jpg`, attestationSha256: HEX("c") },
    }) }); // prettier-ignore
    expect(other.consent).toMatchObject({ attestationKey: `uploads/${user}/x/release.jpg`, attestationSha256: HEX("c") });
  });

  test("ownership: another customer can't read, list or delete it", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t);
    const stranger = await newUser(t);
    const c = await call("server_character_create", { p_user_id: owner, p_character: real(owner) });
    expect(await call("server_character_get", { p_user_id: stranger, p_id: c.id })).toBeNull();
    expect(await call("server_character_list", { p_user_id: stranger })).toEqual([]);
    expect(await call("server_character_revoke", { p_user_id: stranger, p_id: c.id })).toBe(false);
    expect(await call("server_character_get", { p_user_id: owner, p_id: c.id })).not.toBeNull();
    expect(await call("server_character_get", { p_user_id: owner, p_id: "not-an-id" })).toBeNull();
  });

  test("delete revokes the consent; the row stays as the audit trail", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const c = await call("server_character_create", { p_user_id: user, p_character: real(user) });
    expect(await call("server_character_revoke", { p_user_id: user, p_id: c.id, p_at: "2026-11-29T00:00:00.000Z" })).toBe(true);
    expect(await call("server_character_get", { p_user_id: user, p_id: c.id })).toBeNull();
    expect(await call("server_character_list", { p_user_id: user })).toEqual([]);
    expect(await call("server_character_revoke", { p_user_id: user, p_id: c.id })).toBe(false);
    const row = await t.run((ctx) => ctx.db.query("ai_characters").collect());
    expect(row[0].deleted_at).toBe("2026-11-29T00:00:00.000Z");
    expect(row[0].consent?.revoked_at).toBe("2026-11-29T00:00:00.000Z");
    expect(row[0].consent?.statement_sha256).toBe(HEX("b"));
  });

  test("the rules hold here too: own pictures only, a real face needs an adult's consent with matching hashes", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const make = (o: Record<string, unknown>) => call("server_character_create", { p_user_id: user, p_character: real(user, o) });
    await expect(make({ references: [{ key: "uploads/someone-else/a.png", sha256: HEX("a") }] })).rejects.toThrow(/invalid reference/);
    await expect(make({ references: [{ key: `uploads/${user}/a.png`, sha256: "nope" }] })).rejects.toThrow(/invalid reference/);
    await expect(make({ consent: null })).rejects.toThrow(/consent required/);
    await expect(make({ consent: { ...real(user).consent, adult: false } })).rejects.toThrow(/consent required/);
    await expect(make({ consent: { ...real(user).consent, referenceSha256: [HEX("d")] } })).rejects.toThrow(/invalid consent/);
    await expect(make({ consent: { ...real(user).consent, subject: "someone_else" } })).rejects.toThrow(/release required/);
    await expect(make({ kind: "fictional" })).rejects.toThrow(/invalid kind/);
    const made = await make({ name: "Nova", kind: "fictional", references: [], consent: null });
    expect(made).toMatchObject({ kind: "fictional", consent: null });
    await expect(call("server_character_create", { p_user_id: crypto.randomUUID(), p_character: real(user) })).rejects.toThrow(/user not found/);
  });
});

describe("Epoch switches: the Motion and AI video names can be saved per customer", () => {
  test("new names save; unknown ones are still refused", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await call("server_epoch_set_features", { p_user_id: user, p_features: ["explainer", "ai_characters", "editing"] });
    expect(await call("server_epoch_user", { p_user_id: user })).toMatchObject({ features: ["ai_characters", "editing", "explainer"] });
    await expect(call("server_epoch_set_features", { p_user_id: user, p_features: ["teleport"] })).rejects.toThrow(/invalid feature/);
  });
});
