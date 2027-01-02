/**
 * The questions and answers of a chat, kept in this browser so that a refresh does not wipe them. Edits come back from
 * the server; an answer is free and makes no job, so nothing there remembers it. Only the chat's own id is a key: a
 * chat is opened from the server first, which shows it to its owner alone.
 */
export type ChatNote = { after: number; ask: string; reply: string; suggestions: string[]; action?: { label: string; message: string } };
type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "era:chat-notes";
const CHATS = 20;
const NOTES = 40;

function all(box: Box): { id: string; notes: ChatNote[] }[] {
  try {
    const v: unknown = JSON.parse(box.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === "string" && Array.isArray(x.notes)) : [];
  } catch {
    return [];
  }
}

export function readNotes(box: Box, id: string): ChatNote[] {
  return (all(box).find((c) => c.id === id)?.notes ?? []).filter((n) => typeof n?.ask === "string" && typeof n?.reply === "string" && Number.isInteger(n?.after));
}

export function addNote(box: Box, id: string, note: ChatNote): void {
  const chats = all(box);
  const notes = [...(chats.find((c) => c.id === id)?.notes ?? []), note].slice(-NOTES);
  try {
    box.setItem(KEY, JSON.stringify([{ id, notes }, ...chats.filter((c) => c.id !== id)].slice(0, CHATS)));
  } catch {
    // the browser's storage is full or switched off: the answer is still on the screen
  }
}

/** Also the edit that was being set up: its words and file names are the account's, and browsers are shared. */
export function forgetNotes(box: Box): void {
  try {
    box.removeItem(KEY);
    box.removeItem("era-genesis-draft");
  } catch {
    // nothing was kept
  }
}

/** The turns of a chat with its answers back in the places where they were given. */
export function withNotes<T extends { kind: string }>(turns: readonly T[], notes: readonly ChatNote[], make: (n: ChatNote, i: number) => T[]): T[] {
  const out: T[] = [];
  const put = (jobs: number) => notes.forEach((n, i) => n.after === jobs && out.push(...make(n, i)));
  let jobs = 0;
  put(0);
  for (const t of turns) {
    out.push(t);
    if (t.kind === "job") put(++jobs);
  }
  notes.forEach((n, i) => n.after > jobs && out.push(...make(n, i)));
  return out;
}
