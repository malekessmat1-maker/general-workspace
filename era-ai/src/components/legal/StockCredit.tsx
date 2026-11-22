/**
 * Where automatic stock b-roll comes from, shown next to every stock b-roll switch. Pexels' API guidelines ask for a
 * visible "Photos provided by Pexels" link wherever its media is used, Pixabay's ask that users are shown where
 * images and videos come from, and Wikimedia Commons' CC BY clips need their author credited: each placed clip's own
 * credit (author, licence, page) is kept with the edit, and these are the sources.
 */
export const STOCK_SOURCES = [
  { name: "Pixabay", label: "Images and videos from Pixabay", href: "https://pixabay.com" },
  { name: "Pexels", label: "Photos and videos provided by Pexels", href: "https://www.pexels.com" },
  { name: "Wikimedia Commons", label: "Videos from Wikimedia Commons", href: "https://commons.wikimedia.org" },
  { name: "Prelinger Archives", label: "Public-domain films from the Prelinger Archives", href: "https://archive.org/details/prelinger" },
] as const;

export function StockCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      {STOCK_SOURCES.map((s, i) => (
        <span key={s.name}>
          {i > 0 ? " · " : null}
          <a className="underline underline-offset-2 hover:text-ink-2" href={s.href} target="_blank" rel="noreferrer">
            {s.label}
          </a>
        </span>
      ))}
      . Each clip&apos;s own credit is kept with your edit and listed on{" "}
      <a className="underline underline-offset-2 hover:text-ink-2" href="/legal/credits#stock-b-roll">
        Credits
      </a>
      .
    </p>
  );
}
