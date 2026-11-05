import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { LogoutButton } from "./LogoutButton";

export function PortalShell({ user, children, crumbs }: { user: { name: string; email: string; role: string }; children: ReactNode; crumbs?: { href?: string; label: string }[] }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/portal" aria-label="Portal home">
              <Logo />
            </Link>
            <span className="hidden h-5 w-px bg-line sm:block" />
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-[13px] text-stone sm:flex">
              <Link href="/portal" className="hover:text-ink">
                Client portal
              </Link>
              {crumbs?.map((c, i) => (
                <span key={i} className="flex min-w-0 items-center gap-2">
                  <span>/</span>
                  {c.href ? (
                    <Link href={c.href} className="truncate hover:text-ink">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="truncate text-ink">{c.label}</span>
                  )}
                </span>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[13px] font-medium leading-tight">{user.name}</p>
              {!user.email.endsWith(".invalid") && <p className="text-[11px] text-stone">{user.email}</p>}
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1320px] px-4 pb-24 pt-8 sm:px-6">{children}</main>
    </div>
  );
}
