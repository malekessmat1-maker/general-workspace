"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { EmailUpdates } from "@/components/forms/EmailUpdates";
import { ButtonLink } from "@/components/ui/Button";
import { primaryNav } from "@/content/site";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./AccountMenu";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // On the homepage the header joins the dark hero stage until you scroll past it.
  const darkPage = (p: string) => p === "/" || p === "/creators" || p.startsWith("/creators/") || p === "/early-access" || p === "/community" || p.startsWith("/community/");
  const [overStage, setOverStage] = useState(darkPage(pathname));
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      // The dark stage runs from the hero through the "Start creating" band.
      const stage = document.querySelector<HTMLElement>("[data-dark-stage]") ?? document.getElementById("create") ?? document.getElementById("engine");
      setOverStage(Boolean(stage) && stage!.getBoundingClientRect().bottom > 68);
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
        overStage ? "stage-dark border-white/[0.06] bg-[#0b0b0c]/90 text-ink supports-[backdrop-filter]:backdrop-blur-md" : scrolled ? "border-line bg-bg/95 supports-[backdrop-filter]:bg-bg/85 supports-[backdrop-filter]:backdrop-blur-md" : "border-transparent bg-bg",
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
            {primaryNav.map((item, i) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "group flex items-baseline gap-2 rounded-full px-4 py-2.5 text-[0.9375rem] transition-colors",
                    isActive(item.href) ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <span className={cn("font-mono text-[0.6875rem]", isActive(item.href) ? "text-accent-ink" : "text-muted/70 group-hover:text-accent-ink")}>
                    0{i + 1}
                  </span>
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
                <Link href={item.href} className="flex items-baseline justify-between py-5">
                  <span className="t-h2">{item.label}</span>
                  <span className="font-mono text-xs text-accent-ink">0{i}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3">
            <ButtonLink href="/create" size="lg" arrow>
              Create a video
            </ButtonLink>
            <ButtonLink href="/login" size="lg" variant="outline">
              Log in / Sign up
            </ButtonLink>
            <EmailUpdates source="Mobile menu" />
          </div>
        </nav>
      </dialog>
    </header>
  );
}
