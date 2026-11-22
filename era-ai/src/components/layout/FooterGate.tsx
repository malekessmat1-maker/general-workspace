"use client";

import { usePathname } from "next/navigation";

/** Full-height app screens (the chat, the editor) don't show the site footer. */
export function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/chat" || pathname.startsWith("/chat/") || pathname === "/editor") return null;
  return <>{children}</>;
}
