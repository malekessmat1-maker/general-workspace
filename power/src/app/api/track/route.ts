import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { q } from "@/lib/server/db";

export const runtime = "nodejs";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram/i;
const Body = z.object({
  type: z.enum(["view", "click"]),
  path: z.string().min(1).max(200),
  target: z.string().max(80).optional(),
  visitor: z.string().regex(/^[a-zA-Z0-9-]{8,64}$/),
  referrer: z.string().max(300).optional(),
});

/** Anonymous analytics beacon: one row per page view or tracked click. No names, emails or IPs are stored. */
export const POST = handle(async (req: NextRequest) => {
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return new NextResponse(null, { status: 204 });
  const b = Body.parse(JSON.parse(await req.text()));
  if (/^\/(admin|portal|api|login|welcome|pay|order)(\/|$)/.test(b.path)) return new NextResponse(null, { status: 204 });
  let ref: string | null = null;
  if (b.referrer) {
    try {
      const host = new URL(b.referrer).hostname.replace(/^www\./, "");
      if (host && host !== req.nextUrl.hostname.replace(/^www\./, "")) ref = host;
    } catch {}
  }
  const device = /mobi|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop";
  await q(`insert into site_events (type, path, target, visitor, referrer, device) values ($1,$2,$3,$4,$5,$6)`, [
    b.type,
    b.path.split("?")[0],
    b.target ?? null,
    b.visitor,
    ref,
    device,
  ]);
  return new NextResponse(null, { status: 204 });
});
