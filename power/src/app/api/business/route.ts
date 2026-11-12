import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id } from "@/lib/server/db";
import { handle, HttpError } from "@/lib/server/http";
import { notify } from "@/lib/server/notify";
import { BUSINESS_EMAIL, priceBusiness } from "@/lib/business";
import { formatEgp } from "@/lib/catalog";

const Body = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  company: z.string().trim().max(160).optional().default(""),
  email: z.string().trim().email("Please enter a valid email").max(200),
  phone: z.string().trim().max(40).optional().default(""),
  details: z.string().trim().max(5000).optional().default(""),
  picks: z.array(z.object({ service: z.string().max(40), option: z.string().max(40) })).min(1, "Pick at least one service").max(20),
  website: z.string().max(0).optional().or(z.literal("")), // honeypot
});

const hits = new Map<string, number[]>();
function rateLimit(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (list.length >= 5) throw new HttpError(429, "Too many applications. Please try again in a few minutes.");
  list.push(now);
  hits.set(ip, list);
}

/** A business applies: we store what they picked and the range they saw, tell the team, and they email us. */
export const POST = handle(async (req: Request) => {
  rateLimit(req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local");
  const b = Body.parse(await req.json().catch(() => ({})));
  const { lines, min, max } = priceBusiness(b.picks);
  if (!lines.length) throw new HttpError(400, "Pick at least one service");
  if (b.website) return NextResponse.json({ ok: true });
  const services = lines.map((l) => `${l.service.name} — ${l.option.label} (${formatEgp(l.option.min)}–${formatEgp(l.option.max)})`).join("\n");
  const appId = id("biz");
  await q(
    `insert into business_applications (id, name, company, email, phone, services, details, estimate_min, estimate_max) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [appId, b.name, b.company || null, b.email, b.phone || null, services, b.details || null, min, max],
  );
  await notify(`💼 Business request from ${b.name}${b.company ? ` (${b.company})` : ""}: ${lines.map((l) => `${l.service.name} ${l.option.label}`).join(", ")} · ${formatEgp(min)}–${formatEgp(max)}`, {
    kind: "business",
    path: "/admin/business",
  });
  return NextResponse.json({ ok: true, id: appId, email: BUSINESS_EMAIL });
});
