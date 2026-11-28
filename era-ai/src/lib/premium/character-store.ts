import type { Character, CharacterStore } from "./characters.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** AI characters on Convex: every call is a token-gated server_character_* function scoped to the customer (convex/rpc/characters.ts). */
export function createCharacterStore(rpc: Rpc): CharacterStore {
  return {
    create(c) {
      const { id, userId, createdAt, deletedAt, consent, ...rest } = c;
      void id;
      void createdAt;
      void deletedAt;
      const k = consent ? (({ revokedAt, ...x }) => (void revokedAt, x))(consent) : null;
      return rpc<Character>("server_character_create", { p_user_id: userId, p_character: { ...rest, consent: k } });
    },
    get(id, userId) {
      return rpc<Character | null>("server_character_get", { p_user_id: userId, p_id: id });
    },
    async list(userId) {
      return (await rpc<Character[] | null>("server_character_list", { p_user_id: userId })) ?? [];
    },
    async revoke(id, userId, at) {
      return (await rpc<boolean>("server_character_revoke", { p_user_id: userId, p_id: id, p_at: at })) === true;
    },
  };
}
