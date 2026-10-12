/**
 * Hands a prompt from the homepage / Create page to the chat, surviving a
 * sign-up or log-in detour. Kept in localStorage for up to an hour.
 */
export type PendingChat = {
  prompt: string;
  output: "motion" | "graphic";
  aspect: "9:16" | "16:9" | "1:1" | "4:5";
  durationSeconds: number;
  lookId?: string | null;
  visuals?: "graphics" | "mixed";
  narration?: boolean;
  music?: boolean;
  /** Reference images already uploaded on the Create page. */
  references?: { key: string; name: string; size: number }[];
};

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

const SKIP_KEY = "era.chat.skipCustomise";
export const getSkipCustomise = () => {
  try {
    return localStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
};
export const setSkipCustomise = (v: boolean) => {
  try {
    if (v) localStorage.setItem(SKIP_KEY, "1");
    else localStorage.removeItem(SKIP_KEY);
  } catch {}
};
