import { NextResponse } from "next/server";
import { productionStatus, studioEnabled } from "@/lib/epoch-studio";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!studioEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    return NextResponse.json(await productionStatus(id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
