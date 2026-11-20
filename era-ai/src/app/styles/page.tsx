import type { Metadata } from "next";
import { StyleLibraryDraft } from "@/components/styles/StyleLibraryDraft";

/**
 * DRAFT — the style library page. Not linked from the navigation, the footer, the homepage or the sitemap, and kept out
 * of search engines (noindex) until the owner approves it. See docs/drafts/styles-page.md for exactly what it shows.
 */
export const metadata: Metadata = {
  title: "Style library (draft)",
  description: "5,000 edit styles in five families: captions, pop-ups, motion graphics, full motion and hybrid.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/styles" },
};

export default function StylesPage() {
  return <StyleLibraryDraft />;
}
