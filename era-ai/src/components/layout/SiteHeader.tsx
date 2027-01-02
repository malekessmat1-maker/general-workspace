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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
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
      className="stage-dark pointer-events-none sticky top-0 z-[250] text-ink"
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <div className="container-era pt-2.5">
      <div className={cn("pointer-events-auto flex h-[56px] items-center justify-between gap-6 rounded-full border pl-5 pr-2 backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300", scrolled ? "border-white/15 bg-[#0b0b0d]/75 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)]" : "border-white/[0.08] bg-[#0b0b0d]/35")}>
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
                  title={item.hint}
                  className={cn(
                    "group flex items-baseline gap-2 rounded-full px-3 py-2.5 text-[0.9375rem] transition-colors xl:px-4",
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
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        className="pointer-events-auto m-0 h-dvh max-h-none w-full max-w-none bg-bg p-0 text-ink backdrop:bg-transparent open:flex open:flex-col"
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
        <nav aria-label="Mobile" className="container-era flex flex-1 flex-col justify-between gap-8 overflow-y-auto pb-10 pt-4">
          <ul className="border-t border-line">
            {primaryNav.map((item, i) => (
              <li key={item.href} className="border-b border-line">
                <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className="flex items-baseline justify-between gap-4 py-4">
                  <span className="min-w-0">
                    <span className="t-h3 block">{item.label}</span>
                    <span className="mt-0.5 block text-sm text-muted">{item.hint}</span>
                  </span>
                  <span className="font-mono text-xs text-accent-ink">0{i + 1}</span>
                </Link>
              </li>
            ))}
            <li className="flex flex-wrap gap-x-5 gap-y-2 py-4 text-sm text-ink-2">
              {[{ href: "/", label: "Home" }, { href: "/projects", label: "My projects" }, { href: "/creators", label: "My DNA" }, { href: "/settings", label: "Settings" }].map((l) => (
                <Link key={l.href} href={l.href} className="underline-offset-4 hover:underline">
                  {l.label}
                </Link>
              ))}
            </li>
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
