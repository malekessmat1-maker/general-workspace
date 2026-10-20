import { NextResponse } from "next/server";
import { communityListingSchema } from "@/lib/community";
import { dnaProblems } from "@/lib/dna";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const throttle = limit(req, "community-browse", 80);
  if (throttle) return throttle;
  const db = await supabaseServer();
  const { data, error } = await db.from("community_templates")
    .select("id,creator_id,creator_name,title,description,category,tags,price_cents,thumbnail_url,preview_video_url,published,created_at")
    .eq("published", true).order("created_at", { ascending: false }).limit(200);
  if (error) return jsonError(503, "Community is temporarily unavailable.");
  const q = new URL(req.url).searchParams.get("q")?.trim().toLowerCase().slice(0, 100);
  const templates = (data ?? []).filter((t) => !q || [t.title,t.description,t.creator_name,t.category,...t.tags].join(" ").toLowerCase().includes(q));
  return NextResponse.json({ templates }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const throttle = limit(req, "community-publish", 8);
  if (throttle) return throttle;
  const user = await currentUser();
  if (!user) return jsonError(401, "Sign in to publish a template.");
  let parsed;
  try { parsed = communityListingSchema.safeParse(await readJson(req, 90_000)); }
  catch { return jsonError(400, "Invalid listing details."); }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid listing.");
  const p = parsed.data;
  const issues = dnaProblems(p.dna);
  if (issues.length) return jsonError(400, issues.join(" "));
  const db = await supabaseServer();
  const { data: listing, error } = await db.from("community_templates").insert({
    creator_id: user.id, creator_name: p.creatorName, title: p.title, description: p.description,
    category: p.category, tags: [...new Set(p.tags)], price_cents: p.priceCents,
    thumbnail_url: p.thumbnailUrl, preview_video_url: p.previewVideoUrl, published: false,
  }).select("id").single();
  if (error || !listing) return jsonError(500, "Couldn't create the listing.");
  const { error: payloadError } = await db.from("community_template_dna").insert({ template_id: listing.id, dna: p.dna });
  if (payloadError) {
    console.error("[community] DNA save failed:", payloadError.message);
    return jsonError(500, "Listing draft saved, but its DNA couldn't be attached. Contact support.");
  }
  const { error: publishError } = await db.from("community_templates").update({ published: true }).eq("id", listing.id);
  if (publishError) return jsonError(500, "Listing saved, but publishing failed. Contact support.");
  return NextResponse.json({ id: listing.id, ok: true }, { status: 201 });
}
