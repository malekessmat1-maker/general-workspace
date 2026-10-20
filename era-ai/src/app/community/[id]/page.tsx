import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Film, LockKeyhole, ShieldCheck } from "lucide-react";
import { TemplateAction } from "@/components/community/TemplateAction";
import { money, type CommunityListing } from "@/lib/community";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const db = await supabaseServer();
  const { data } = await db.from("community_templates").select("title,description").eq("id", id).eq("published", true).maybeSingle();
  return { title: data ? data.title + " — Era Community" : "Community template", description: data?.description || "Editing DNA shared by Era creators." };
}

export default async function CommunityTemplatePage({ params }: Props) {
  const { id } = await params;
  const db = await supabaseServer();
  const { data } = await db.from("community_templates")
    .select("id,creator_id,creator_name,title,description,category,tags,price_cents,thumbnail_url,preview_video_url,published,created_at")
    .eq("id", id).eq("published", true).maybeSingle();
  if (!data) notFound();
  const t = data as CommunityListing;
  const user = await currentUser();
  let owned = false;
  if (user && t.price_cents > 0 && t.creator_id !== user.id) {
    const { data: purchase } = await db.from("community_sales").select("id").eq("template_id", t.id).eq("buyer_id", user.id).eq("status", "paid").maybeSingle();
    owned = Boolean(purchase);
  }
  const canUse = t.price_cents === 0 || owned || t.creator_id === user?.id;
  return <div data-dark-stage className="creators min-h-[calc(100svh-68px)] bg-[#0c0d11] text-white">
    <div className="container-era max-w-6xl pb-24 pt-12">
      <Link href="/community" className="inline-flex items-center gap-2 text-sm text-white/55 hover:text-white"><ArrowLeft className="size-4" /> Back to Community</Link>
      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div>
          <div className="flex aspect-video items-center justify-center overflow-hidden rounded-[22px] border border-white/10 bg-[radial-gradient(circle_at_50%_50%,#252c42,#101116_70%)]">
            {t.preview_video_url ? <video className="h-full w-full object-contain" controls poster={t.thumbnail_url || undefined} preload="metadata" src={t.preview_video_url} /> :
              t.thumbnail_url ? <img className="size-full object-cover" alt={"Example editing style for " + t.title} src={t.thumbnail_url} /> :
                <Film className="size-14 text-[#8FB0FF]" strokeWidth={1} />}
          </div>
          <div className="mt-8 rounded-[20px] border border-white/10 bg-white/[0.035] p-6">
            <h2 className="font-display text-2xl font-semibold">About this editing style</h2>
            <p className="mt-4 whitespace-pre-wrap leading-relaxed text-white/65">{t.description}</p>
            <div className="mt-7 flex flex-wrap gap-2">
              {t.tags.map((tag) => <Link href={"/community?q=" + encodeURIComponent(tag)} key={tag} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/60">#{tag}</Link>)}
            </div>
          </div>
        </div>
        <aside>
          <div className="sticky top-24 rounded-[22px] border border-white/15 bg-[#171820] p-7">
            <p className="font-mono text-xs uppercase tracking-widest text-[#8FB0FF]">{t.category} / Editor DNA</p>
            <h1 className="mt-5 font-display text-[clamp(2.2rem,4vw,3.7rem)] font-semibold leading-[1.02] tracking-[-.05em]">{t.title}</h1>
            <p className="mt-3 text-sm text-white/55">Made by <span className="font-semibold text-white">{t.creator_name}</span></p>
            <div className="my-8 flex items-center justify-between border-y border-white/10 py-6">
              <span className="text-sm text-white/50">Template price</span><strong className="font-display text-3xl">{money(t.price_cents)}</strong>
            </div>
            <Suspense fallback={<p className="text-sm text-white/45">Loading access…</p>}>
              <TemplateAction templateId={t.id} priceCents={t.price_cents} canUse={canUse} isCreator={user?.id === t.creator_id} signedIn={Boolean(user)} />
            </Suspense>
            <div className="mt-7 space-y-4 border-t border-white/10 pt-6 text-sm text-white/55">
              <p className="flex items-center gap-3"><ShieldCheck className="size-4 text-[#8FB0FF]" /> Safe, account-linked access</p>
              <p className="flex items-center gap-3"><LockKeyhole className="size-4 text-[#8FB0FF]" /> Paid source DNA is private until purchase</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>;
}
