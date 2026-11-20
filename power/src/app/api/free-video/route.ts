import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id } from "@/lib/server/db";
import { handle, HttpError } from "@/lib/server/http";
import { notify } from "@/lib/server/notify";
import { SENDER_EMAIL, sendEmail } from "@/lib/server/email";
import { freeVideoReceived, freeVideoToPower } from "@/lib/server/emailTemplates";

const Body = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email").max(200),
  channel: z.string().trim().max(300).optional().default(""),
  platform: z.string().trim().max(60).optional().default(""),
  idea: z.string().trim().min(10, "Tell us a little about the video you want (10+ characters)").max(4000),
  footageLink: z.string().trim().max(500).optional().default(""),
  website: z.string().max(0).optional().or(z.literal("")), // honeypot
});

const hits = new Map<string, number[]>();

/** "Apply for a free video": stored, emailed to contact@powerstudios.online, Telegram alert, confirmation to the applicant. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 30 * 60_000);
  if (list.length >= 3) throw new HttpError(429, "Too many applications. Please try again later.");
  hits.set(ip, [...list, now]);

  const b = Body.parse(await req.json().catch(() => ({})));
  if (b.website) return NextResponse.json({ ok: true });
  const appId = id("fv");
  await q(`insert into free_video_applications (id, name, email, channel, platform, idea, footage_link) values ($1,$2,$3,$4,$5,$6,$7)`, [
    appId,
    b.name,
    b.email,
    b.channel || null,
    b.platform || null,
    b.idea,
    b.footageLink || null,
  ]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");
  const app = { name: b.name, email: b.email, channel: b.channel, platform: b.platform, idea: b.idea, footageLink: b.footageLink };
  await sendEmail({ ...freeVideoToPower(app, site), to: SENDER_EMAIL, replyTo: b.email, kind: "free_video" });
  await sendEmail({ ...freeVideoReceived(app, site), to: b.email, kind: "free_video_confirm" });
  await notify(`🎁 Free video application from ${b.name} (${b.email})${b.platform ? ` · ${b.platform}` : ""}: ${b.idea.slice(0, 160)}`, { kind: "free_video", path: "/admin/free-videos" });
  return NextResponse.json({ ok: true });
});
