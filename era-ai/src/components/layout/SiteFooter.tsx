import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { EmailUpdates } from "@/components/forms/EmailUpdates";
import { business, footerNav, legalPlaceholder, site } from "@/content/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-bg">
      <div className="container-era grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-5 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
            Motion graphics and editing for creators, brands and teams. Choose a style, upload your footage, and we build the
            motion around it.
          </p>
          <a href={`mailto:${site.contactEmail}`} className="mt-6 inline-block font-mono text-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
            {site.contactEmail}
          </a>
          <EmailUpdates source="Footer" className="mt-6 max-w-sm" />
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-4 md:col-span-7">
          {Object.entries(footerNav).map(([heading, links]) => (
            <div key={heading}>
              <h2 className="t-label text-muted">{heading}</h2>
              <ul className="mt-4 space-y-1">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-block py-1.5 text-[0.9375rem] text-ink-2 transition-colors hover:text-accent-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="container-era flex flex-col gap-3 border-t border-line py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p>© {new Date().getFullYear()} Era AI. All rights reserved.</p>
          {/* The seller's identity, as payment providers and German law (§5 DDG) require. */}
          <p className="text-xs">
            {business.tradingName} · {business.owner ?? legalPlaceholder.owner} · {business.address ?? legalPlaceholder.address} ·{" "}
            <a href={`mailto:${site.contactEmail}`} className="underline underline-offset-2 hover:text-ink">{site.contactEmail}</a> ·{" "}
            <Link href="/imprint" className="underline underline-offset-2 hover:text-ink">Imprint</Link>
          </p>
        </div>
        <p className="font-mono text-xs">Prices in USD{business.smallBusinessVat ? " · No VAT charged (§19 UStG)" : ""}</p>
      </div>
    </footer>
  );
}
