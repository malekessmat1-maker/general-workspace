import { NextResponse } from "next/server";
import { oauthSecret } from "@/lib/api-auth";
import { sameOrigin } from "@/lib/http";
import { issueCode, readClient, validChallenge } from "@/lib/oauth";
import { currentUser } from "@/lib/supabase/server";

/** The consent form posts here: "Allow" issues a one-time code, "Cancel" reports access_denied. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const form = await req.formData();
  const get = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : "");
  const secret = oauthSecret();
  const client = readClient(secret, get("client_id"));
  const redirectUri = get("redirect_uri");
  if (!client || !client.r.includes(redirectUri)) return NextResponse.json({ error: "Invalid client or redirect." }, { status: 400 });

  const target = new URL(redirectUri);
  const state = get("state");
  if (state) target.searchParams.set("state", state);
  if (get("decision") !== "allow") {
    target.searchParams.set("error", "access_denied");
    return NextResponse.redirect(target, 303);
  }
  if (!validChallenge(get("code_challenge"))) {
    target.searchParams.set("error", "invalid_request");
    return NextResponse.redirect(target, 303);
  }
  target.searchParams.set("code", issueCode(secret, { userId: user.id, clientId: get("client_id"), redirectUri, codeChallenge: get("code_challenge") }));
  target.searchParams.set("iss", new URL(req.url).origin);
  return NextResponse.redirect(target, 303);
}
