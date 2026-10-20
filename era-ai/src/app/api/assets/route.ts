import { NextResponse } from "next/server";
import { list } from "@vercel/blob";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { assetPrefix } from "@/lib/storage/config";

/** Lists just this customer's private Blob asset keys; URLs are not shared. */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ assets: [], notice: "Cloud asset listing needs Blob storage." });
  try {
    const assets: { key: string; name: string; size: number; uploadedAt: string }[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: assetPrefix(account.id), limit: 100, ...(cursor ? { cursor } : {}) });
      for (const item of page.blobs) {
        const key = item.pathname;
        const leaf = key.split("/").pop() ?? key;
        assets.push({ key, name: leaf.replace(/^[a-f0-9]{8}-/, ""), size: item.size, uploadedAt: item.uploadedAt.toISOString() });
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor && assets.length < 500);
    return NextResponse.json({ assets }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError(503, "The asset library could not be loaded.");
  }
}
