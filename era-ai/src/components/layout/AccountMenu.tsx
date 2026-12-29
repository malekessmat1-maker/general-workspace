"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Infinity as InfinityIcon, Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { forgetNotes } from "@/lib/chat-notes";

const CONVEX = process.env.NEXT_PUBLIC_ERA_BACKEND?.trim().toLowerCase() === "convex";

type Account = { email: string; name: string | null; balance: number; unlimited: boolean; priority: boolean; isAdmin: boolean };

/** Fetches the signed-in account; refreshes on auth changes and navigation. */
export function useAccount() {
  const pathname = usePathname();
  const [state, setState] = useState<{ ready: boolean; account: Account | null }>({ ready: false, account: null });
  const [version, setVersion] = useState(0);
  // Sign-in and sign-out navigate (router.replace / a form post), so the pathname change refetches the account; the
  // Convex auth client isn't mounted on most pages (components/auth/AuthBoundary.tsx).

  useEffect(() => {
    // The Supabase client is only loaded on the Supabase backend, so Convex pages don't download it.
    let sub: { unsubscribe: () => void } | null = null;
    let gone = false;
    if (!CONVEX) {
      void import("@/lib/supabase/client").then(({ supabaseBrowser }) => {
        if (!gone) sub = supabaseBrowser().auth.onAuthStateChange(() => setVersion((v) => v + 1)).data.subscription;
      });
    }
    const onCredits = () => setVersion((v) => v + 1);
    window.addEventListener("era:credits", onCredits);
    return () => {
      gone = true;
      sub?.unsubscribe();
      window.removeEventListener("era:credits", onCredits);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { account: Account | null }) => !cancelled && setState({ ready: true, account: d.account }))
      .catch(() => !cancelled && setState({ ready: true, account: null }));
    return () => {
      cancelled = true;
    };
  }, [pathname, version]);

  return state;
}

export function CreditsChip({ account, className }: { account: Account; className?: string }) {
  return (
    <Link
      href="/settings?tab=billing"
      className={cn("inline-flex h-11 items-center gap-1.5 rounded-full border border-line px-3.5 font-mono text-sm tabular-nums hover:border-line-strong", className)}
      aria-label={account.unlimited ? "Unlimited credits" : `${account.balance} credits — usage and billing`}
    >
      {account.priority && <Zap className="size-3.5 text-accent-ink" fill="currentColor" aria-hidden />}
      {account.unlimited ? <InfinityIcon className="size-4" aria-hidden /> : account.balance.toLocaleString("en-US")}
      <span className="text-muted">cr</span>
    </Link>
  );
}

export function AccountMenu() {
  const { ready, account } = useAccount();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close after navigation (adjust state during render rather than in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!ready) return <span className="hidden h-11 w-40 sm:block" aria-hidden />;
  if (!account) {
    return (
      <div className="hidden items-center gap-1 sm:flex">
        <Link href="/login" className="rounded-full px-4 py-2.5 text-[0.9375rem] text-ink hover:bg-surface">
          Log in
        </Link>
        <ButtonLink href="/signup" variant="ink">
          Sign up
        </ButtonLink>
      </div>
    );
  }

  const initial = (account.name || account.email).trim().charAt(0).toUpperCase();
  return (
    <div ref={ref} className="relative hidden items-center gap-2 sm:flex">
      <CreditsChip account={account} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex h-11 items-center gap-1 rounded-full border border-line pl-1 pr-2.5 hover:border-line-strong"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-ink font-display text-sm font-semibold text-bg">{initial}</span>
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-[var(--radius-md)] border border-line bg-raised shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{account.name || account.email}</p>
            {account.name && <p className="truncate text-xs text-muted">{account.email}</p>}
            {account.unlimited && <p className="t-label mt-2 text-accent-ink">Admin · unlimited</p>}
          </div>
          <MenuLink href="/create">New project</MenuLink>
          <MenuLink href="/projects">My projects</MenuLink>
          <MenuLink href="/reviews">Reviews</MenuLink>
          <MenuLink href="/team">Team</MenuLink>
          <MenuLink href="/settings">Settings</MenuLink>
          <MenuLink href="/settings?tab=billing">Usage &amp; billing</MenuLink>
          {account.isAdmin && <MenuLink href="/admin">Admin</MenuLink>}
          <form action="/auth/signout" method="post" onSubmit={() => forgetNotes(localStorage)} className="border-t border-line">
            <button role="menuitem" type="submit" className="w-full px-4 py-3 text-left text-sm text-muted hover:bg-surface hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link role="menuitem" href={href} className="block px-4 py-2.5 text-sm hover:bg-surface">
      {children}
    </Link>
  );
}
