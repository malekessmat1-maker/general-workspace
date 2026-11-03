"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex } from "convex/react";
import { useMemo } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { convexAuthFlows, supabaseAuthFlows, type AuthClient } from "./flows";

export { friendlyAuthError, type AuthClient, type CodeKind } from "./flows";

const BACKEND = process.env.NEXT_PUBLIC_ERA_BACKEND?.trim().toLowerCase() === "convex" ? "convex" : "supabase";

/** The account actions for the configured backend. Safe to call on either: the Convex hooks return undefined without their provider. */
export function useAuthClient(): AuthClient {
  const actions = useAuthActions();
  const client = useConvex();
  return useMemo(() => (BACKEND === "convex" ? convexAuthFlows(actions, client) : supabaseAuthFlows(supabaseBrowser)), [actions, client]);
}

