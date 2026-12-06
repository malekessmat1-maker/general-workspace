import Link from "next/link";
import { cn } from "@/lib/cn";
import { LANGS, type Lang, langInfo } from "@/content/i18n";

/** Links to every language version of the landing page, each named in its own language. */
export function LanguageSwitcher({ current, label = "Language", className }: { current: Lang; label?: string; className?: string }) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="flex flex-wrap gap-1.5">
        {LANGS.map((l) => (
          <li key={l}>
            <Link
              href={langInfo[l].path}
              hrefLang={langInfo[l].hreflang}
              lang={langInfo[l].hreflang}
              aria-current={l === current ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full border px-3.5 text-sm transition-colors",
                l === current ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink",
              )}
            >
              {langInfo[l].native}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
