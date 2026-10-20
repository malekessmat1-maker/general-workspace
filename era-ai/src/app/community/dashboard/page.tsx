import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Wallet, ShoppingBag, LayoutTemplate } from "lucide-react";
import { PayoutRequest } from "@/components/community/PayoutRequest";
import { money, type CommunityListing, type CommunitySale } from "@/lib/community";
const dollars = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
import { site } from "@/content/site";
import { getAccount } from "@/lib/account";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My templates & earnings — Community", robots: { index: false } };
export const dynamic = "force-dynamic";
type Withdrawal = { id: string; amount_cents: number; status: string; created_at: string };

export default async function CommunityDashboard() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/community/dashboard");
  const db = await supabaseServer();
  const [own, sales, purchases, withdrawals] = await Promise.all([
    db.from("community_templates").select("id,creator_id,creator_name,title,description,category,tags,price_cents,thumbnail_url,preview_video_url,published,created_at").eq("creator_id", account.id).order("created_at", {ascending:false}),
    db.from("community_sales").select("id,template_id,buyer_id,creator_id,gross_cents,platform_fee_cents,creator_earnings_cents,status,created_at").eq("creator_id", account.id).order("created_at", {ascending:false}),
    db.from("community_sales").select("id,template_id,buyer_id,creator_id,gross_cents,platform_fee_cents,creator_earnings_cents,status,created_at").eq("buyer_id", account.id).eq("status","paid").order("created_at",{ascending:false}),
    db.from("community_withdrawals").select("id,amount_cents,status,created_at").eq("creator_id",account.id).order("created_at",{ascending:false}),
  ]);
  const listings = (own.data ?? []) as CommunityListing[];
  const completedSales = ((sales.data ?? []) as CommunitySale[]).filter((s) => s.status === "paid");
  const revenue = completedSales.reduce((a,s) => a + s.gross_cents, 0);
  const earned = completedSales.reduce((a,s) => a + s.creator_earnings_cents, 0);
  const held = ((withdrawals.data ?? []) as Withdrawal[]).filter((w) => ["requested","approved","paid"].includes(w.status)).reduce((a,w) => a + w.amount_cents,0);
  const available = Math.max(0, earned-held);
  const bought = (purchases.data ?? []) as CommunitySale[];
  const { data: purchasedListings } = bought.length ? await db.from("community_templates")
    .select("id,title,creator_name,price_cents").in("id",bought.map((s)=>s.template_id)) : {data:[]};
  const listNames = new Map((purchasedListings ?? []).map((t) => [t.id,t]));
  return <div data-dark-stage className="creators min-h-screen bg-[#0c0d11] text-white">
    <div className="container-era max-w-6xl pb-24 pt-12">
      <Link href="/community" className="inline-flex items-center gap-2 text-sm text-white/55 hover:text-white"><ArrowLeft className="size-4" /> Explore Community</Link>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-5 border-b border-white/10 pb-9">
        <div><p className="font-mono text-xs uppercase tracking-widest text-[#98b3ff]">My creator studio</p><h1 className="mt-4 font-display text-5xl font-semibold tracking-[-.05em]">Templates & earnings</h1><p className="mt-3 text-white/55">Track your community sales and manage the DNA styles you share.</p></div>
        <Link href="/community/new" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#3B6CFF] px-5 text-sm font-semibold">Create template <ArrowUpRight className="size-4" /></Link>
      </div>
      <div className="mt-9 grid gap-4 md:grid-cols-3">
        <Stat label="Gross template sales" value={dollars(revenue)} icon={<ShoppingBag className="size-5" />} note="Before Era's 10% share" />
        <Stat label="Creator earnings" value={dollars(earned)} icon={<Wallet className="size-5" />} note="90% of verified paid sales" />
        <Stat label="Available to request" value={dollars(available)} icon={<LayoutTemplate className="size-5" />} note="After pending and past withdrawal requests" />
      </div>
      <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[22px] border border-white/10 bg-white/[0.035] p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="font-display text-2xl font-semibold">My published templates</h2><span className="font-mono text-xs text-white/40">{listings.length} listings</span></div>
          {listings.length ? <div className="mt-5 divide-y divide-white/10">{listings.map((t) => <Link href={"/community/" + t.id} key={t.id} className="flex items-center justify-between gap-5 py-4 hover:text-[#b0c5ff]"><div><p className="font-medium">{t.title}</p><p className="mt-1 text-xs text-white/45">{t.category} · {t.published ? "Public" : "Draft"}</p></div><span className="shrink-0 font-mono text-sm">{money(t.price_cents)}</span></Link>)}</div> : <p className="mt-6 text-sm text-white/50">You haven't shared any templates yet.</p>}
        </section>
        <section className="rounded-[22px] border border-white/10 bg-white/[0.035] p-6">
          <h2 className="font-display text-2xl font-semibold">Withdraw earnings</h2>
          <p className="mt-2 text-sm text-white/55">You can request the money earned from your templates and send Era an email to arrange the payment.</p>
          <PayoutRequest availableCents={available} contactEmail={site.contactEmail} />
        </section>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-[22px] border border-white/10 bg-white/[0.035] p-6">
          <h2 className="font-display text-2xl font-semibold">Recent sales</h2>
          {completedSales.length ? <div className="mt-5 divide-y divide-white/10">{completedSales.slice(0,20).map((s) => <div key={s.id} className="flex justify-between gap-3 py-3 text-sm"><span className="text-white/60">{new Date(s.created_at).toLocaleDateString("en-US")} · Template sale</span><span className="font-mono text-[#a7bfff]">+{money(s.creator_earnings_cents)}</span></div>)}</div> : <p className="mt-5 text-sm text-white/50">No paid sales yet. Your first sale will appear here after payment clears.</p>}
        </section>
        <section className="rounded-[22px] border border-white/10 bg-white/[0.035] p-6">
          <h2 className="font-display text-2xl font-semibold">Purchased templates</h2>
          {bought.length ? <div className="mt-5 divide-y divide-white/10">{bought.map((s) => <Link href={"/community/" + s.template_id} key={s.id} className="flex justify-between gap-3 py-3 text-sm hover:text-[#b0c5ff]"><span>{listNames.get(s.template_id)?.title ?? "Purchased DNA"}</span><span className="text-white/50">Use again →</span></Link>)}</div> : <p className="mt-5 text-sm text-white/50">Your paid templates will appear here.</p>}
        </section>
      </div>
      {!!withdrawals.data?.length && <section className="mt-5 rounded-[22px] border border-white/10 bg-white/[0.035] p-6">
        <h2 className="font-display text-xl font-semibold">Withdrawal requests</h2>
        <div className="mt-4 divide-y divide-white/10">{((withdrawals.data ?? []) as Withdrawal[]).map((w) => <div key={w.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><span>{new Date(w.created_at).toLocaleDateString("en-US")} · {w.status}</span><span className="font-mono">{money(w.amount_cents)}</span></div>)}</div>
      </section>}
    </div>
  </div>;
}
function Stat({label,value,note,icon}:{label:string;value:string;note:string;icon:React.ReactNode}) {
  return <div className="rounded-[20px] border border-white/10 bg-[#191b23] p-6">
    <div className="flex items-center justify-between text-white/50"><span className="text-xs uppercase tracking-wider">{label}</span>{icon}</div>
    <p className="mt-6 font-display text-4xl font-semibold">{value}</p><p className="mt-3 text-xs text-white/45">{note}</p>
  </div>;
}
