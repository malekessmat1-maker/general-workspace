import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one, id } from "@/lib/server/db";
import { createSession, hashPassword } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { sendWelcomeEmail } from "@/lib/server/accountEmails";

const Body = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

const hits = new Map<string, number[]>();

/** Create a POWER website account (not a client-portal login: BOOSTER opens only with a client code) and send the welcome email. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  if (list.length >= 10) throw new HttpError(429, "Too many sign-ups. Please try again later.");
  hits.set(ip, [...list, now]);

  const body = Body.parse(await req.json().catch(() => ({})));
  if (await one(`select 1 from users where email = $1`, [body.email])) throw new HttpError(409, "An account with this email already exists — log in instead.");
  const uid = id("usr");
  await q(`insert into users (id, email, name, password_hash, role) values ($1,$2,$3,$4,'client')`, [uid, body.email, body.name, await hashPassword(body.password)]);
  await createSession(uid);
  await sendWelcomeEmail({ id: uid, email: body.email, name: body.name });
  return NextResponse.json({ redirect: "/" });
});
