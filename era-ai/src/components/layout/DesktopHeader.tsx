"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { FolderOpen } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { primaryNav } from "@/content/site";
import { cn } from "@/lib/cn";
import { DESKTOP_HOME } from "@/lib/desktop";
import { AccountMenu } from "./AccountMenu";
import { ThemeToggle } from "./ThemeToggle";

/** The website's header pages that the app leaves out (the app has no pricing page: credits are local). */
const appNav = primaryNav.filter((item) => item.href !== "/pricing");

const noop = () => () => {};
/** "mac" | "win" | "other": the window controls sit top-left on a Mac and top-right on Windows. */
const platform = () => (/Macintosh/.test(navigator.userAgent) ? "mac" : /Windows/.test(navigator.userAgent) ? "win" : "other");

/**
 * The desktop app's top bar, in place of the website header: it is the window's title bar (drag it to move the window),
 * with Era's tools, projects and the account. 68 px tall plus a 1 px line, like the website header, so full-height
 * screens (chat, editor) fit the same way.
 */
export function DesktopHeader() {
  const pathname = usePathname();
  const os = useSyncExternalStore(noop, platform, () => "other");
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const noDrag = { WebkitAppRegion: "no-drag" } as React.CSSProperties;

  return (
    <header
      className="stage-dark sticky top-0 z-[250] h-[69px] border-b border-white/[0.08] bg-[#0b0b0d]/90 text-ink backdrop-blur-xl"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
    >
      <div className={cn("flex h-[68px] items-center gap-4 pl-5 pr-3", os === "mac" && "pl-[84px]", os === "win" && "pr-[150px]")}>
        <Link href={DESKTOP_HOME} className="shrink-0 rounded-sm" style={noDrag}>
          <Logo />
          <span className="sr-only"> Studio</span>
        </Link>

        <nav aria-label="Tools" className="min-w-0 flex-1 overflow-x-auto">
          <ul className="flex items-center gap-0.5">
            {appNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  title={item.hint}
                  style={noDrag}
                  className={cn(
                    "block whitespace-nowrap rounded-lg px-3 py-2 text-[0.9375rem] transition-colors",
                    isActive(item.href) ? "bg-white/[0.08] text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-2" style={noDrag}>
          <Link
            href="/projects"
            aria-current={isActive("/projects") ? "page" : undefined}
            className={cn("inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[0.9375rem]", isActive("/projects") ? "bg-white/[0.08] text-ink" : "text-muted hover:text-ink")}
          >
            <FolderOpen className="size-4" aria-hidden />
            Projects
          </Link>
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
