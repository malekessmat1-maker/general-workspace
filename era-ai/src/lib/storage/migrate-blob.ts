import type { ObjectStore } from "./object-store.ts";

/**
 * One-time copy of the old private Vercel Blob store into R2, under the SAME pathnames (uploads/…, records/…, renders/…),
 * so every key Era already has on record keeps working. Used by /api/admin/migrate-blob (owner only).
 *
 * Idempotent and resumable: an object already in R2 with the same size is skipped, so each call copies at most
 * `batch` missing files and reports what is left; call it again until `done`. Bodies are streamed from Vercel to R2
 * without being read by the Worker (no CPU spent on the bytes). Talks to the Blob API over fetch (no SDK).
 */

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type BlobEntry = { pathname: string; url: string; size: number };
export type MigrateResult = {
  total: number;
  alreadyInR2: number;
  copied: number;
  failed: number;
  remaining: number;
  copiedBytes: number;
  done: boolean;
  errors: string[];
};

const API = "https://vercel.com/api/blob";

/** The store id inside a read-write token (vercel_blob_rw_<storeId>_<secret>). */
export function blobStoreId(token: string): string {
  const id = token.split("_")[3] ?? "";
  if (!/^[A-Za-z0-9]+$/.test(id)) throw new Error("OLD_VERCEL_BLOB_TOKEN doesn't look like a Vercel Blob read-write token");
  return id;
}

export async function listBlobs(token: string, fetchImpl: Fetch = fetch): Promise<BlobEntry[]> {
  const storeId = blobStoreId(token);
  const out: BlobEntry[] = [];
  let cursor: string | undefined;
  do {
    const q = new URLSearchParams({ limit: "1000" });
    if (cursor) q.set("cursor", cursor);
    const res = await fetchImpl(`${API}/?${q}`, {
      headers: { authorization: `Bearer ${token}`, "x-api-version": "12", "x-vercel-blob-store-id": storeId },
    });
    if (!res.ok) throw new Error(`Vercel Blob list answered ${res.status}`);
    const page = (await res.json()) as { blobs: BlobEntry[]; cursor?: string; hasMore?: boolean };
    for (const b of page.blobs) out.push({ pathname: b.pathname, url: b.url, size: Number(b.size) });
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

export async function copyBlobBatch(opts: { token: string; store: ObjectStore; batch: number; fetchImpl?: Fetch }): Promise<MigrateResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const blobs = await listBlobs(opts.token, fetchImpl);
  const r: MigrateResult = { total: blobs.length, alreadyInR2: 0, copied: 0, failed: 0, remaining: 0, copiedBytes: 0, done: false, errors: [] };
  for (const b of blobs) {
    if ((await opts.store.size(b.pathname).catch(() => null)) === b.size) {
      r.alreadyInR2++;
      continue;
    }
    if (r.copied + r.failed >= opts.batch) {
      r.remaining++;
      continue;
    }
    try {
      const res = await fetchImpl(b.url, { headers: { authorization: `Bearer ${opts.token}` } });
      if (!res.ok || !res.body) throw new Error(`download answered ${res.status}`);
      await opts.store.put(b.pathname, res.body, res.headers.get("content-type") ?? "application/octet-stream", b.size);
      if ((await opts.store.size(b.pathname)) !== b.size) throw new Error("size differs after upload");
      r.copied++;
      r.copiedBytes += b.size;
    } catch (err) {
      r.failed++;
      r.remaining++;
      r.errors.push(`${(err as Error).message}`.slice(0, 200));
    }
  }
  r.done = r.remaining === 0 && r.failed === 0;
  return r;
}
