import { NextResponse } from "next/server";
import { API_LOCKED_MESSAGE, corsHeaders } from "@/lib/api-auth";

export const unauthorized = () =>
  NextResponse.json(
    { error: { code: "unauthorized", message: "Send Authorization: Bearer era_sk_… (create a key in Era AI → Settings → API & integrations)." } },
    { status: 401, headers: corsHeaders },
  );

export const failure = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status, headers: corsHeaders });

export const locked = (feature: "assistant" | "api" = "api") => failure(402, "api_access_required", API_LOCKED_MESSAGE(feature));
