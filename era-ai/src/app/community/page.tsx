import type { Metadata } from "next";
import { Marketplace } from "@/components/community/Marketplace";
import type { CommunityListing } from "@/lib/community";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Community — Discover editing DNA",
  description: "Explore free and paid editing DNA templates shared by Era creators. Find a style, save it, and make it yours.",
  alternates: { canonical: "/community" },
};
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const db = await supabaseServer();
  const { data, error } = await db.from("community_templates")
    .select("id,creator_id,creator_name,title,description,category,tags,price_cents,thumbnail_url,preview_video_url,published,created_at")
    .eq("published", true).order("created_at", { ascending: false }).limit(200);
  return <>{error && <p role="alert" className="bg-danger/10 p-3 text-center text-sm text-danger">Community is temporarily unavailable.</p>}<Marketplace templates={(data ?? []) as CommunityListing[]} /></>;
}
