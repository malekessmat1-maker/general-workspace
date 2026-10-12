"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { primaryNav } from "@/content/site";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./AccountMenu";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // On the homepage the header sits transparently over the hero film until you scroll past it.
  const [overStage, setOverStage] = useState(pathname === "/");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      const stage = document.getElementById("hero");
      setOverStage(Boolean(stage) && stage!.getBoundingClientRect().bottom > 80);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // Close the mobile menu after any navigation.
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,color] duration-300",
        overStage
          ? cn("stage-dark text-ink", scrolled ? "border-white/[0.08] bg-charcoal/70 supports-[backdrop-filter]:backdrop-blur-md" : "border-transparent bg-transparent")
          : scrolled
            ? "border-line bg-bg/95 supports-[backdrop-filter]:bg-bg/85 supports-[backdrop-filter]:backdrop-blur-md"
            : "border-transparent bg-bg",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <div className="container-era flex h-[68px] items-center justify-between gap-6">
        <Link href="/" className="rounded-sm">
          <Logo />
          <span className="sr-only"> home</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {primaryNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "relative flex rounded-full px-4 py-2.5 text-[0.9375rem] transition-colors",
                    isActive(item.href) ? "text-ink after:absolute after:inset-x-4 after:bottom-1 after:h-px after:bg-highlight-ink" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AccountMenu />
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            aria-label="Open menu"
            aria-haspopup="dialog"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line text-ink lg:hidden"
          >
            <Menu className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-full max-w-none bg-bg p-0 text-ink backdrop:bg-transparent open:flex open:flex-col"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) dialogRef.current?.close();
        }}
      >
        <div className="container-era flex h-[68px] shrink-0 items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close menu"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <nav aria-label="Mobile" className="container-era flex flex-1 flex-col justify-between pb-10 pt-6">
          <ul className="border-t border-line">
            {[{ href: "/", label: "Home" }, ...primaryNav, { href: "/projects", label: "My projects" }, { href: "/settings", label: "Settings" }].map((item, i) => (
              <li key={item.href} className="border-b border-line">
                <Link href={item.href} className="flex items-baseline justify-between py-4">
                  <span className="font-serif text-4xl">{item.label}</span>
                  <span className="font-mono text-xs text-muted">{String(i).padStart(2, "0")}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3">
            <ButtonLink href="/create" size="lg" arrow>
              Start creating
            </ButtonLink>
            <ButtonLink href="/login" size="lg" variant="outline">
              Log in / Sign up
            </ButtonLink>
          </div>
        </nav>
      </dialog>
    </header>
  );
}
