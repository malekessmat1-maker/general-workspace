/**
 * The customer's own b-roll: extra videos uploaded with an edit (the + menu's "B-roll footage", or videos dropped
 * into a chat that already has its main footage). Unlike main clips they aren't transcribed or joined: the planner
 * may cut away to them, and the render lays each one full frame over the edit (muted, so the speaker carries on).
 * Pure, so it's tested without a sandbox.
 */

export const MAX_BROLL = 10;

export type BrollItem = { key: string; name?: string; duration?: number };

/** Where a render or the player fetches the n-th b-roll (resolved by the sandbox or the preview, never public). */
export const BROLL_URL_PREFIX = "era-media:broll/";
export const brollUrl = (n: number) => `${BROLL_URL_PREFIX}${n}`;

/** The b-roll index of a scene's media URL, or null. */
export function brollIndex(url: string | null | undefined): number | null {
  if (!url || !url.startsWith(BROLL_URL_PREFIX)) return null;
  const rest = url.slice(BROLL_URL_PREFIX.length);
  return /^\d{1,2}$/.test(rest) ? Number(rest) : null;
}

/** The name the plan uses for the n-th b-roll (0-based): "B-roll 1", "B-roll 2" … */
export const brollLabel = (n: number) => `B-roll ${n + 1}`;

const cleanName = (name: string | undefined) => (name ?? "").replace(/["\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/** A key the customer may use as b-roll: one of their own uploads (never a style reference under refs/). */
export function isOwnBrollKey(key: string, userId: string): boolean {
  if (key.length > 300 || key.includes("..") || key.includes("//") || !/^[A-Za-z0-9._/-]+$/.test(key)) return false;
  return key.startsWith(`uploads/${userId}/`) && !key.startsWith(`uploads/${userId}/refs/`);
}

/** The planner's instruction for the customer's b-roll, or null without any. */
export function brollInstruction(broll: readonly BrollItem[] | null | undefined): string | null {
  if (!broll?.length) return null;
  const list = broll
    .slice(0, MAX_BROLL)
    .map((b, i) => `${brollLabel(i)}${cleanName(b.name) ? ` "${cleanName(b.name)}"` : ""}${b.duration && b.duration > 0 ? ` (${b.duration.toFixed(1)} s)` : ""}`)
    .join(", ");
  return [
    `CUSTOMER B-ROLL: ${broll.length} video${broll.length === 1 ? "" : "s"} of their own to cut away to: ${list}.`,
    'Use each one once as a cutaway of about 2-4 seconds where it illustrates what is being said: a "broll" scene with "media": {"kind": "video", "query": "B-roll <n>"} (exactly that name).',
    "The speaker's voice keeps playing under a cutaway; don't cover the opening hook or the last line, and keep cutaways apart.",
  ].join(" ");
}

/**
 * Which stored b-roll a sandbox or the player asked for: `?broll=<n>` (0-based) of the job's b-roll. Only the owner's
 * own uploads are ever served. Null for anything else.
 */
export function brollKeyFor(userId: string, input: { broll?: BrollItem[] } | null | undefined, param: string | null): { key: string; name: string } | null {
  if (param === null || !/^\d{1,2}$/.test(param)) return null;
  const item = input?.broll?.[Number(param)];
  if (!item || !isOwnBrollKey(item.key, userId)) return null;
  return { key: item.key, name: (item.name ?? item.key.split("/").pop() ?? "b-roll").slice(0, 255) };
}

/** A job's b-roll list, cleaned: the customer's own keys only, each once, at most MAX_BROLL. */
export function cleanBroll(list: readonly BrollItem[] | null | undefined, userId: string, exclude: readonly string[] = []): BrollItem[] {
  const seen = new Set(exclude);
  const out: BrollItem[] = [];
  for (const b of list ?? []) {
    if (!b?.key || seen.has(b.key) || !isOwnBrollKey(b.key, userId)) continue;
    seen.add(b.key);
    out.push({
      key: b.key,
      ...(b.name ? { name: b.name.slice(0, 255) } : {}),
      ...(typeof b.duration === "number" && Number.isFinite(b.duration) && b.duration > 0 ? { duration: Math.round(Math.min(b.duration, 36_000) * 100) / 100 } : {}),
    });
    if (out.length >= MAX_BROLL) break;
  }
  return out;
}
