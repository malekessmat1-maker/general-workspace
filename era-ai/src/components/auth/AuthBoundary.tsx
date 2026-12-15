import type { ReactNode } from "react";
import "./app.css";
import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import { ConvexClientProvider } from "@/components/auth/ConvexClientProvider";
import { convexUrl, onConvex } from "@/lib/backend";

/**
 * Convex Auth's browser client, mounted only on the pages that sign in or change the account (login, signup, password
 * pages, settings, developers). Everywhere else the session lives in cookies the server reads, the header asks
 * /api/me, and sign-out is a plain form post, so marketing pages don't download or start the auth client (a socket
 * and ~80 KB of script). ERA_BACKEND=supabase adds nothing. shouldHandleCode=false: codes are typed, never ?code= links.
 */
export function AuthBoundary({ children }: { children: ReactNode }) {
  if (!onConvex() || !convexUrl()) return <>{children}</>;
  return (
    <ConvexAuthNextjsServerProvider shouldHandleCode={false}>
      <ConvexClientProvider>{children}</ConvexClientProvider>
    </ConvexAuthNextjsServerProvider>
  );
}
