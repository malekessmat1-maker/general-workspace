"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { scrollToHash } from "@/components/SmoothScroll";
import { gsap } from "@/lib/gsap";

export const NAV_LINKS = [
  { href: "#work", label: "Work" },
  { href: "#services", label: "Services" },
  { href: "#pricing", label: "Pricing" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#about", label: "About" },
];

export function Nav({ revealed }: { revealed: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  // Entrance — choreographed with the intro's final stage.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!revealed) {
      shown.current = false;
      gsap.set(el, { yPercent: -140, opacity: 0 });
      return;
    }
    if (shown.current) return;
    shown.current = true;
    gsap.to(el, { yPercent: 0, opacity: 1, duration: 1.3, ease: "expo.out", delay: 0.15 });
  }, [revealed]);

  useEffect(() => {
    // Highlight the nav section that crosses the middle of the screen (none on the hero or the
    // sections between nav items). Checked at most once per frame.
    let raf = 0;
    const measure = () => {
      raf = 0;
      setScrolled(window.scrollY > 24);
      const mid = window.innerHeight * 0.45;
      let found: string | null = null;
      for (const l of NAV_LINKS) {
        const el = document.querySelector(l.href);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) found = l.href;
      }
      setActive(found);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Sliding highlight behind the active link.
  useEffect(() => {
    const wrap = linksRef.current;
    const p = pill.current;
    if (!wrap || !p) return;
    const a = active ? wrap.querySelector<HTMLElement>(`a[href="${active}"]`) : null;
    if (!a) {
      p.style.opacity = "0";
      return;
    }
    p.style.opacity = "1";
    p.style.width = `${a.offsetWidth}px`;
    p.style.transform = `translateX(${a.offsetLeft}px)`;
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const go = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    setOpen(false);
    scrollToHash(href);
  };

  return (
    <>
      <header
        ref={ref}
        className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-5"
        style={{ opacity: 0 }}
      >
        <nav
          aria-label="Primary"
          className={`mx-auto flex h-[60px] max-w-[1320px] items-center justify-between gap-4 rounded-full pl-4 pr-2 transition-[background-color,box-shadow,backdrop-filter] duration-500 sm:h-[64px] sm:pl-5 ${scrolled ? "glass" : "bg-transparent"}`}
        >
          <Link href="/" aria-label="POWER — home" onClick={(e) => go(e, "#top")}>
            <Logo />
          </Link>

          <div ref={linksRef} className="relative hidden items-center rounded-full bg-mist/90 p-1.5 hairline lg:flex">
            <span
              ref={pill}
              aria-hidden="true"
              className="absolute left-0 top-1.5 h-[calc(100%-12px)] rounded-full bg-white shadow-[0_2px_10px_-4px_rgba(11,11,13,0.25)] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ opacity: 0 }}
            />
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={(e) => go(e, l.href)}
                aria-current={active === l.href ? "true" : undefined}
                className={`relative z-[1] rounded-full px-5 py-2 text-[13.5px] font-medium tracking-[-0.01em] transition-colors duration-300 ${active === l.href ? "text-ink" : "text-ink/60 hover:text-ink"}`}
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link href="/business" data-track="cta:business:nav" className="hidden rounded-full px-4 py-2 text-[13.5px] font-medium text-ink/70 transition hover:text-ink lg:inline-flex">
              For businesses
            </Link>
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-[13.5px] font-medium text-ink/70 transition hover:text-ink xl:inline-flex">
              Log in
            </Link>
            <Link href="/login?mode=signup" className="hidden rounded-full px-4 py-2 text-[13.5px] font-medium text-ink transition hover:text-crimson xl:inline-flex">
              Sign up
            </Link>
            <Link
              href="/try"
              data-track="cta:try:nav"
              className="hidden h-11 items-center rounded-full border border-crimson/40 bg-white px-5 text-[13.5px] font-medium text-crimson transition hover:bg-crimson hover:text-white sm:h-12 sm:px-6 md:inline-flex"
            >
              Try us out
            </Link>
            <MagneticButton href="/#pricing" variant="dark" className="!h-11 !px-5 sm:!h-12 sm:!px-6">
              Get Started
              <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" />
            </MagneticButton>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white hairline lg:hidden"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile menu */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`fixed inset-0 z-[60] bg-paper transition-[clip-path] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden ${open ? "[clip-path:circle(150%_at_100%_0)]" : "pointer-events-none [clip-path:circle(0%_at_100%_0)]"}`}
        hidden={!open && undefined}
      >
        <div className="flex h-full flex-col px-6 pb-8 pt-6">
          <div className="flex items-center justify-between">
            <Logo />
            <button type="button" aria-label="Close menu" className="flex h-11 w-11 items-center justify-center rounded-full bg-white hairline" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <ul className="mt-14 flex flex-col gap-1">
            {NAV_LINKS.map((l, i) => (
              <li key={l.href} style={{ transitionDelay: open ? `${120 + i * 50}ms` : "0ms" }} className={`transition-all duration-700 ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>
                <a href={l.href} onClick={(e) => go(e, l.href)} tabIndex={open ? 0 : -1} className="display block py-2 text-[44px] text-ink">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-col gap-3">
            <MagneticButton href="/#pricing" variant="crimson" className="w-full">
              Get Started
            </MagneticButton>
            <Link href="/try" data-track="cta:try:menu" className="grid h-14 place-items-center rounded-full bg-white text-[15px] font-medium text-ink hairline" tabIndex={open ? 0 : -1}>
              Try us out
            </Link>
            <Link href="/business" data-track="cta:business:menu" className="grid h-14 place-items-center rounded-full bg-ink text-[15px] font-medium text-white" tabIndex={open ? 0 : -1}>
              For businesses
            </Link>
            <Link href="/free-video" data-track="cta:free-video:menu" className="grid h-14 place-items-center rounded-full border border-crimson/40 bg-white text-[15px] font-medium text-crimson" tabIndex={open ? 0 : -1}>
              Apply for a free video
            </Link>
            <div className="flex items-center justify-center gap-6 text-[14px] font-medium">
              <Link href="/login" className="text-stone" tabIndex={open ? 0 : -1}>
                Log in
              </Link>
              <Link href="/login?mode=signup" className="text-ink" tabIndex={open ? 0 : -1}>
                Sign up
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
