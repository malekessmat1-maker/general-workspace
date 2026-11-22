import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { warmVoice } from "@/lib/voice/epoch-voiceover";

export const runtime = "nodejs";

/** POST /api/voice/warm: the voice tool opened, so start a speech worker now (the voiceover then starts fast). */
export async function POST() {
  const account = await getAccount();
  if (!account) return NextResponse.json({ warming: false }, { status: 401 });
  return NextResponse.json({ warming: await warmVoice(account.id) }, { status: 202 });
}
