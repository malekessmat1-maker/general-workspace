"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex } from "convex/react";
import { useMemo } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { convexAuthFlows, supabaseAuthFlows, type AuthClient } from "./flows";
import { PWNED_PASSWORD } from "./pwned";

export { friendlyAuthError, type AuthClient, type CodeKind } from "./flows";

const BACKEND = process.env.NEXT_PUBLIC_ERA_BACKEND?.trim().toLowerCase() === "convex" ? "convex" : "supabase";

/** Settings password change: refuse a password from a known breach (api/account/password-check; fails open). */
async function checkNewPassword(password: string): Promise<void> {
  const r = await fetch("/api/account/password-check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
  }).catch(() => null);
  const data = (await r?.json().catch(() => null)) as { pwned?: boolean } | null;
  if (data?.pwned) throw new Error(PWNED_PASSWORD);
}

/** The account actions for the configured backend. Safe to call on either: the Convex hooks return undefined without their provider. */
export function useAuthClient(): AuthClient {
  const actions = useAuthActions();
  const client = useConvex();
  return useMemo(
    () => (BACKEND === "convex" ? convexAuthFlows(actions, client, checkNewPassword) : supabaseAuthFlows(supabaseBrowser)),
    [actions, client],
  );
}

