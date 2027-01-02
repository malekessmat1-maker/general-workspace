"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { gsap } from "@/lib/gsap";

/** Accessible modal: focus trap, Esc to close, scroll lock, focus restore. */
export function Dialog({ open, onClose, labelledBy, children, className = "" }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    if (!el) return;
    const restore = document.activeElement as HTMLElement | null;
    window.__lenis?.stop();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.35 });
      gsap.fromTo(panel.current, { y: 50, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: "expo.out" });
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const f = el.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
      window.__lenis?.start();
      restore?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div ref={ref} className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 backdrop-blur-md sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={labelledBy} className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[28px] ${className}`}>
        <button data-autofocus onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-paper text-ink transition hover:bg-mist">
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  );
}
