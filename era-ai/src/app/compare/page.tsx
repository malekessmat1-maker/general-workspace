import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";

/**
 * DRAFT — Era compared with CapCut, OpusClip and Submagic. Not linked anywhere, not in the sitemap, noindex. Every
 * competitor cell cites the official page it came from (docs/drafts/compare-sources.md has the URLs, the access date
 * and the exact wording). Prices and plans change often: re-check every source before this goes live.
 * Admins only: everyone else gets a 404 (the middleware answers signed-out visitors with a real 404 status).
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Era compared (draft)",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/compare" },
};

const ACCESSED = "20 November 2026";
const SOURCES = [
  { n: 1, name: "CapCut — Pricing", url: "https://www.capcut.com/pricing" },
  { n: 2, name: "CapCut — Auto caption generator", url: "https://www.capcut.com/tools/auto-caption-generator" },
  { n: 3, name: "OpusClip — Home", url: "https://www.opus.pro/" },
  { n: 4, name: "OpusClip — Pricing", url: "https://www.opus.pro/pricing" },
  { n: 5, name: "Submagic — Home", url: "https://www.submagic.co/" },
  { n: 6, name: "Submagic — Pricing", url: "https://www.submagic.co/pricing" },
] as const;

type Cell = { text: string; src?: number[] };
const COLS = ["Era", "CapCut", "OpusClip", "Submagic"] as const;
const ROWS: { label: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  {
    label: "What it’s for",
    cells: [
      { text: "Turning your raw clips into a finished edit from a chat message: cuts, captions, graphics and music." },
      { text: "A full video editor (desktop, web and mobile) with templates and AI tools.", src: [1, 2] },
      { text: "“Turns long videos into high-quality viral clips, and publishes them to all social platforms in one click.”", src: [3] },
      { text: "“Create captivating short-form videos in seconds”; captions, cuts, B-roll, zooms, motion graphics and music added automatically.", src: [5] },
    ],
  },
  {
    label: "How you work",
    cells: [
      { text: "Describe the video in a sentence; ask for changes in the chat." },
      { text: "Edit on a timeline yourself, with AI features to help.", src: [1] },
      { text: "Upload a long video; it picks the clips. An AI editor lets you take “full editing control, or let our AI take over”.", src: [3] },
      { text: "Upload a video; captions and edits are added automatically, then you adjust.", src: [5] },
    ],
  },
  {
    label: "Free plan",
    cells: [
      { text: "No free tier — plans are monthly." },
      { text: "Yes: free templates and basic editing tools.", src: [1] },
      { text: "Yes: up to 1080p, clips kept 3 days, watermark on animated caption templates.", src: [4] },
      { text: "No free plan listed on the pricing page.", src: [6] },
    ],
  },
  {
    label: "Paid plans start at",
    cells: [
      { text: "See Era’s pricing page." },
      { text: "Pro $19.99/month (“for reference only”; final price after sign-in).", src: [1] },
      { text: "Starter $15/month.", src: [4] },
      { text: "Starter $19/month, or $12/month billed yearly (15 captioned videos, up to 2 min each).", src: [6] },
    ],
  },
  {
    label: "Caption languages",
    cells: [
      { text: "Captions in the language you speak (detected automatically); Arabic right to left." },
      { text: "“Multiple languages” (not listed).", src: [2] },
      { text: "English, German, Spanish, French, Portuguese “and other 20 more languages”.", src: [3] },
      { text: "“118 languages”.", src: [5] },
    ],
  },
  {
    label: "Brand kit",
    cells: [
      { text: "Logo, colours and fonts saved once; every edit ends on your logo." },
      { text: "Not stated on the pages checked." },
      { text: "Brand templates: 1 on Free and Starter, up to 4 on Pro.", src: [4] },
      { text: "“Brand Kit” on Pro; “Add logos & brand assets” on Business.", src: [6] },
    ],
  },
  {
    label: "Several takes of one shoot",
    cells: [
      { text: "Up to 20 clips in one edit, put in story order, or kept in yours." },
      { text: "Not stated on the pages checked." },
      { text: "Not stated on the pages checked." },
      { text: "Not stated on the pages checked." },
    ],
  },
];

export default async function ComparePage() {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  return (
    <>
      <div role="note" className="border-b border-warning/40 bg-warning/10">
        <p className="container-era py-2.5 text-sm text-ink">
          <strong>Draft for the owner’s review.</strong> Not linked anywhere, not indexed. Every competitor fact is cited; sources checked {ACCESSED}.
        </p>
      </div>
      <section aria-labelledby="compare-title" className="section-y">
        <div className="container-era">
          <p className="t-label text-muted">Compare</p>
          <h1 id="compare-title" className="t-h1 mt-4 max-w-[18ch]">Era, CapCut, OpusClip and Submagic</h1>
          <p className="t-lead mt-6 max-w-2xl text-ink-2">
            They’re built for different jobs. Here’s what each one says it does, in its own words, so you can pick the right tool. Trademarks belong to their owners; Era isn’t affiliated with them.
          </p>

          <div className="mt-12 overflow-x-auto rounded-[var(--radius-lg)] border border-line">
            <table className="w-full min-w-[56rem] border-collapse text-start text-sm">
              <caption className="sr-only">Era compared with CapCut, OpusClip and Submagic</caption>
              <thead>
                <tr className="bg-surface">
                  <th scope="col" className="w-44 p-4 text-start font-medium text-muted">
                    <span className="sr-only">Feature</span>
                  </th>
                  {COLS.map((c) => (
                    <th key={c} scope="col" className="p-4 text-start font-display text-lg font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.label} className="border-t border-line align-top">
                    <th scope="row" className="p-4 text-start font-medium">
                      {r.label}
                    </th>
                    {r.cells.map((c, i) => (
                      <td key={i} className={i === 0 ? "bg-accent/[0.06] p-4 text-ink" : "p-4 text-ink-2"}>
                        {c.text}
                        {c.src?.map((n) => (
                          <sup key={n} className="ms-0.5">
                            <a href={`#src-${n}`} aria-label={`Source ${n}`} className="text-accent-ink underline-offset-2 hover:underline">
                              [{n}]
                            </a>
                          </sup>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="t-h3 mt-12 font-display font-semibold">Sources</h2>
          <ol className="mt-4 grid gap-2 text-sm text-ink-2">
            {SOURCES.map((s) => (
              <li key={s.n} id={`src-${s.n}`}>
                [{s.n}] {s.name} —{" "}
                <a href={s.url} rel="nofollow noopener" target="_blank" className="break-all underline underline-offset-2">
                  {s.url}
                </a>{" "}
                (accessed {ACCESSED})
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-muted">
            Era’s own column describes Era as it is today; see <Link href="/pricing" className="underline">pricing</Link> and the{" "}
            <Link href="/privacy" className="underline">privacy policy</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
