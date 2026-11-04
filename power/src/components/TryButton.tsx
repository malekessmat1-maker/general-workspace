"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

// Floating "Try us out" button, bottom right of the public site. Every 5 seconds it does a short,
// smooth bounce (on the `translate` property, so the hover scale still works).
const HIDE = /^\/(try|admin|admin-login|portal|login|checkout|pay|welcome|order|refund-policy)(\/|$)/;

export function TryButton() {
  const path = usePathname();
  if (!path || HIDE.test(path)) return null;
  return (
    <>
      <Link
        href="/try"
        data-track="cta:try:float"
        className="try-float fixed bottom-5 right-5 z-[60] inline-flex h-[60px] items-center gap-2.5 rounded-full bg-crimson pl-5 pr-6 text-[17.5px] font-semibold text-white shadow-[0_22px_48px_-14px_rgba(227,23,55,0.75)] ring-1 ring-white/25 transition hover:scale-[1.04] hover:bg-[#c8102e] sm:bottom-7 sm:right-7 sm:h-[70px] sm:pl-6 sm:pr-8 sm:text-[19px]"
      >
        <Sparkles className="h-[21px] w-[21px] sm:h-6 sm:w-6" /> Try us out
      </Link>
      <style>{`
        @keyframes try-bounce {
          0%, 78%, 100% { translate: 0 0; }
          84% { translate: 0 -16px; }
          90% { translate: 0 0; }
          94% { translate: 0 -6px; }
          97% { translate: 0 0; }
        }
        .try-float { animation: try-bounce 5s cubic-bezier(0.37, 0, 0.63, 1) 2s infinite; }
        @media (prefers-reduced-motion: reduce) { .try-float { animation: none; } }
      `}</style>
    </>
  );
}
