import Link from "next/link";
import { appFooterNav } from "@/content/site";

/** One quiet line under app screens: no marketing links where people are working. */
export function AppFooter() {
  return (
    <footer className="border-t border-line">
      <div className="container-era flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 text-sm text-muted">
        <p>© {new Date().getFullYear()} Era AI</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {appFooterNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block py-1 transition-colors hover:text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
