"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

// Floating "Try us out" button, bottom right of the public site.
const HIDE = /^\/(try|admin|admin-login|portal|login|checkout|pay|welcome|order|refund-policy)(\/|$)/;

export function TryButton() {
  const path = usePathname();
  if (!path || HIDE.test(path)) return null;
  return (
    <Link
      href="/try"
      data-track="cta:try:float"
      className="fixed bottom-4 right-4 z-[60] inline-flex h-12 items-center gap-2 rounded-full bg-crimson pl-4 pr-5 text-[14px] font-semibold text-white shadow-[0_18px_40px_-12px_rgba(227,23,55,0.7)] transition hover:scale-[1.04] hover:bg-[#c8102e] sm:bottom-6 sm:right-6 sm:h-14 sm:pl-5 sm:pr-6 sm:text-[15px]"
    >
      <Sparkles size={17} /> Try us out
    </Link>
  );
}
