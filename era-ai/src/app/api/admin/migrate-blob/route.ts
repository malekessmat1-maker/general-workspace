import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { sameOrigin } from "@/lib/http";
import { copyBlobBatch } from "@/lib/storage/migrate-blob";
import { r2Store } from "@/lib/storage/s3";

export const dynamic = "force-dynamic";

/**
 * One-time copy of the old Vercel Blob files into R2 (lib/storage/migrate-blob.ts). Admins only; needs the
 * OLD_VERCEL_BLOB_TOKEN secret. Idempotent: each call copies up to `?batch=` (default 3, max 10) missing files and
 * reports how many remain; call it again until `"done": true`, then delete the secret. Answers counts only.
 *
 * SECURITY (part-A finding 5): this used to be a GET, meant to be opened directly in the browser —
 * which also means a plain cross-site navigation an admin is lured to open (Lax cookies still ride
 * along) could trigger it with no token needed. It's POST now (`curl -X POST ".../api/admin/migrate-blob?batch=5"`,
 * or an admin-only button), which `sameOrigin` can enforce — a cross-site navigation can't produce a
 * same-origin POST.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const token = process.env.OLD_VERCEL_BLOB_TOKEN?.trim();
  if (!token) return NextResponse.json({ error: "Set the OLD_VERCEL_BLOB_TOKEN secret first." }, { status: 400 });
  const store = r2Store();
  if (!store) return NextResponse.json({ error: "R2 isn't configured (ERA_UPLOADS binding or R2_* keys)." }, { status: 503 });
  const batch = Math.min(Math.max(Math.floor(Number(new URL(req.url).searchParams.get("batch")) || 3), 1), 10);
  try {
    return NextResponse.json(await copyBlobBatch({ token, store, batch }), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[migrate-blob] failed:", (err as Error).message);
    return NextResponse.json({ error: (err as Error).message.slice(0, 200) }, { status: 502 });
  }
}
