import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StyleLibraryDraft } from "@/components/styles/StyleLibraryDraft";
import { getAccount } from "@/lib/account";

/**
 * DRAFT — the style library page. Not linked from the navigation, the footer, the homepage or the sitemap, and kept out
 * of search engines (noindex) until the owner approves it. See docs/drafts/styles-page.md for exactly what it shows.
 * Admins only: everyone else gets a 404 (the middleware answers signed-out visitors with a real 404 status).
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Style library (draft)",
  description: "5,000 edit styles in five families: captions, pop-ups, motion graphics, full motion and hybrid.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/styles" },
};

export default async function StylesPage() {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  return <StyleLibraryDraft />;
}
