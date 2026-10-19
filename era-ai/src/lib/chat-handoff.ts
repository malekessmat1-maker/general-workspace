/**
 * Hands a prompt from the homepage / Create page to the chat, surviving a
 * sign-up or log-in detour. Kept in localStorage for up to an hour.
 */
export type PendingChat = { prompt: string };

const KEY = "era.chat.pending.v1";
const TTL_MS = 60 * 60 * 1000;

export function savePendingChat(p: PendingChat) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), p }));
  } catch {}
}

export function takePendingChat(): PendingChat | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!raw) return null;
    const { at, p } = JSON.parse(raw) as { at: number; p: PendingChat };
    if (Date.now() - at > TTL_MS || typeof p?.prompt !== "string") return null;
    return p;
  } catch {
    return null;
  }
}
