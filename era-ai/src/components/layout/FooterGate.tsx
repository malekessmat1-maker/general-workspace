"use client";

import { usePathname } from "next/navigation";
import { AppFooter } from "./AppFooter";

/** Signed-in tool screens get a one-line footer; marketing pages keep the full one. */
const APP_PREFIXES = ["/projects", "/settings", "/voice", "/edit", "/video", "/clips", "/create", "/upload", "/creators", "/admin", "/style-lab", "/styles", "/checkout", "/team", "/reviews", "/review", "/motion"];

/** Full-height app screens (the chat, the editor) don't show a footer at all. */
export function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/chat" || pathname.startsWith("/chat/") || pathname === "/editor" || pathname.startsWith("/editor/") || pathname.startsWith("/motion/edit/")) return null;
  if (APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return <AppFooter />;
  return <>{children}</>;
}
