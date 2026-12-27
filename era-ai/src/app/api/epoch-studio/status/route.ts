import { NextResponse } from "next/server";
import { productionStatus, studioRequestAccess } from "@/lib/epoch-studio";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const access = await studioRequestAccess();
  if (access === "login") return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (access !== "ok") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    return NextResponse.json(await productionStatus(id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
