import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { warmVoice } from "@/lib/voice/epoch-voiceover";

export const runtime = "nodejs";

/** POST /api/voice/warm: the voice tool opened or a voiceover is being typed, so start a speech worker now (the
 * voiceover then starts fast). Body ``{ language }``: warm the worker that speaks it (default English). */
export async function POST(req: Request) {
  const account = await getAccount();
  if (!account) return NextResponse.json({ warming: false }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { language?: unknown };
  const language = typeof body.language === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(body.language) ? body.language : undefined;
  return NextResponse.json({ warming: await warmVoice(account.id, language) }, { status: 202 });
}
