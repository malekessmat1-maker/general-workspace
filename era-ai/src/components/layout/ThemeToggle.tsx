"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

/** Icon swap is pure CSS (data-theme), so server and client markup always match. */
export function ThemeToggle({ className }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("era-theme", next);
    } catch {
      /* storage unavailable: theme still applies for this visit */
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light and dark mode"
      className={cn(
        "relative inline-flex size-11 items-center justify-center rounded-full border border-line text-ink transition-colors hover:border-line-strong hover:bg-surface",
        className,
      )}
    >
      <Sun className="size-[18px] dark:hidden" aria-hidden />
      <Moon className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}
