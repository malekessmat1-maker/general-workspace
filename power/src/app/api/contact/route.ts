import { NextResponse } from "next/server";
import { contactSchema } from "@/lib/contact-schema";
import { q, id } from "@/lib/server/db";
import { handle, HttpError } from "@/lib/server/http";
import { notify } from "@/lib/server/notify";

// Naive per-instance rate limit. Use a shared store (e.g. Upstash) for multi-instance deployments.
const hits = new Map<string, number[]>();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;

function rateLimit(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (list.length >= LIMIT) throw new HttpError(429, "Too many messages. Please try again in a few minutes.");
  list.push(now);
  hits.set(ip, list);
}

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  rateLimit(ip);
  const data = contactSchema.parse(await req.json());
  if (data.website) return NextResponse.json({ ok: true, emailed: false });

  await q(`insert into contact_messages (id, name, email, company, interest, message) values ($1,$2,$3,$4,$5,$6)`, [
    id("msg"),
    data.name,
    data.email,
    data.company || null,
    data.interest,
    data.message,
  ]);

  await notify(`✉️ New message from ${data.name} (${data.email}): ${data.message.slice(0, 200)}`, { kind: "support" });

  let emailed = false;
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (key && to) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.CONTACT_FROM_EMAIL || "POWER <onboarding@resend.dev>",
          to: [to],
          reply_to: data.email,
          subject: `New POWER enquiry — ${data.interest}`,
          text: `Name: ${data.name}\nEmail: ${data.email}\nCompany: ${data.company || "-"}\nInterest: ${data.interest}\n\n${data.message}`,
        }),
      });
      emailed = res.ok;
      if (!res.ok) console.error("Resend error", res.status, await res.text());
    } catch (e) {
      console.error("Resend request failed", e);
    }
  }

  return NextResponse.json({ ok: true, emailed });
});
