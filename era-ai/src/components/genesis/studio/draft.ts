/**
 * The edit being set up. It is kept in this tab, and beside it in the browser for a day, as long as the uploads stay on the
 * server: a refresh, the style test or a closed tab does not lose a recording that was already sent. What had not arrived is
 * kept by name, so that the page can say so instead of forgetting it.
 */
export type Draft = {
  files: { id: string; name: string; size: number; seconds?: number; tall?: boolean; sound?: boolean }[]; prompt: string; aspect: string; style: string;
  /** They chose the shape themselves. */
  pressed?: boolean;
  /** The example film that was chosen. */
  reference?: string | null;
  /** Videos that were chosen and had not arrived. */
  unsent?: { name: string; size: number }[];
  /** An example film that was chosen and had not arrived. */
  example?: string | null;
  /** The account it belongs to: a browser can be shared. */
  who?: string;
  at?: number;
};
export type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "era-genesis-draft";
export const KEPT_MS = 24 * 3600 * 1000;

function from(box: Box | null): Draft | null {
  try {
    const d = JSON.parse(box?.getItem(KEY) ?? "null") as Draft | null;
    return d && Array.isArray(d.files) && typeof d.prompt === "string" ? d : null;
  } catch {
    return null;
  }
}
/** Private windows may refuse storage: the form still works. */
function boxes(): [Box | null, Box | null] {
  const get = (f: () => Box): Box | null => {
    try {
      return f();
    } catch {
      return null;
    }
  };
  return [get(() => sessionStorage), get(() => localStorage)];
}
const put = (box: Box | null, d: Draft | null) => {
  try {
    if (d) box?.setItem(KEY, JSON.stringify(d));
    else box?.removeItem(KEY);
  } catch {
    // full or switched off
  }
};

/** This tab's draft; without one, the browser's own, when it is this account's and not older than its uploads. */
export function readDraft(who?: string, now = Date.now(), [tab, browser] = boxes()): Draft | null {
  const here = from(tab);
  if (here && (!here.who || !who || here.who === who)) return here;
  const kept = from(browser);
  return kept && who && kept.who === who && now - (kept.at ?? 0) < KEPT_MS ? kept : null;
}

export function saveDraft(d: Draft | null, now = Date.now(), [tab, browser] = boxes()) {
  put(tab, d);
  if (!d) put(browser, null);
  else if (d.who) put(browser, d.files.length || d.unsent?.length || d.prompt.trim() ? { ...d, at: now } : null);
}
