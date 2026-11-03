"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

let client: ConvexReactClient | null = null;

/** Convex Auth in the browser (NEXT_PUBLIC_ERA_BACKEND=convex only; the root layout mounts it). */
export function ConvexClientProvider({ children }: { children: ReactNode }) {
  client ??= new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL ?? "");
  return <ConvexAuthNextjsProvider client={client}>{children}</ConvexAuthNextjsProvider>;
}
