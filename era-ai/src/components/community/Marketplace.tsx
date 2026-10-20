"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Film, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { CATEGORIES, money, type CommunityListing } from "@/lib/community";

export function Marketplace({ templates }: { templates: CommunityListing[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All styles");
  const [price, setPrice] = useState("All templates");
  const filtered = useMemo(() => templates.filter((t) => {
    const q = query.trim().toLowerCase();
    return (!q || [t.title, t.description, t.creator_name, t.category, ...t.tags].join(" ").toLowerCase().includes(q))
      && (category === "All styles" || t.category === category)
      && (price === "All templates" || (price === "Free" ? t.price_cents === 0 : t.price_cents > 0));
  }), [templates, query, category, price]);

  return (
    <div data-dark-stage className="creators min-h-[calc(100svh-68px)] bg-[#0c0d11] text-white">
      <section className="relative overflow-hidden border-b border-white/10">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_10%,rgba(59,108,255,.19),transparent_50%)]" />
        <div className="container-era relative pb-14 pt-14 md:pb-20 md:pt-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[.19em] text-[#98b3ff]">Era / Community / Creator marketplace</p>
            <Link href="/community/dashboard" className="text-sm text-white/70 underline underline-offset-4 hover:text-white">My templates & earnings</Link>
          </div>
          <div className="mt-12 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <h1 className="font-display text-[clamp(3.4rem,8vw,7.3rem)] font-semibold leading-[.94] tracking-[-.06em]">The community<br /><span className="text-[#98b3ff]">edits with.</span></h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/60">Discover the DNA behind editing styles you love. Find an editor’s rhythm, motion, transitions and visual language — then make it your own.</p>
            </div>
            <Link href="/community/new" className="inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-[#101114] transition-transform hover:-translate-y-0.5">
              Share a template <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-12 grid gap-3 rounded-[20px] border border-white/15 bg-white/[0.045] p-3 md:grid-cols-[1fr_200px_180px]">
            <label className="flex min-h-12 items-center gap-3 rounded-xl bg-white/[0.04] px-4">
              <Search className="size-5 text-white/45" aria-hidden />
              <span className="sr-only">Search editing templates or styles</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a template, editor or editing style…" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/35" />
            </label>
            <label className="flex min-h-12 items-center gap-2 rounded-xl border border-white/10 px-3 text-sm">
              <SlidersHorizontal className="size-4 text-[#98b3ff]" aria-hidden />
              <span className="sr-only">Filter by style</span>
              <select className="w-full bg-[#14151a] py-2 text-white outline-none" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>All styles</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="flex min-h-12 items-center rounded-xl border border-white/10 px-3 text-sm">
              <span className="sr-only">Filter by price</span>
              <select className="w-full bg-[#14151a] py-2 text-white outline-none" value={price} onChange={(e) => setPrice(e.target.value)}>
                <option>All templates</option><option>Free</option><option>Paid</option>
              </select>
            </label>
          </div>
        </div>
      </section>
      <section className="container-era pb-28 pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><p className="font-mono text-xs tracking-[.12em] text-[#98b3ff]">DISCOVER</p><h2 className="mt-2 font-display text-3xl font-semibold">Explore templates</h2></div>
          <p className="font-mono text-xs text-white/45">{filtered.length} {filtered.length === 1 ? "template" : "templates"}</p>
        </div>
        {filtered.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((t) => <Link href={"/community/" + t.id} key={t.id} className="group overflow-hidden rounded-[20px] border border-white/10 bg-[#16171b] transition-colors hover:border-[#789aff]/60">
              <div className="relative aspect-[16/10] overflow-hidden bg-[radial-gradient(circle_at_50%_45%,#252a3c,#101116_70%)]">
                {t.thumbnail_url ? <img src={t.thumbnail_url} alt={"Preview for " + t.title} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /> :
                  <div className="flex size-full flex-col items-center justify-center gap-3 text-white/45"><Film className="size-12 text-[#98b3ff]" strokeWidth={1} /><span className="font-mono text-[10px] uppercase tracking-[.3em]">Editor DNA</span></div>}
                <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/70 px-3 py-1.5 font-mono text-xs text-white backdrop-blur">{money(t.price_cents)}</span>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#98b3ff]">{t.category}</span>
                  <ArrowUpRight className="size-4 text-white/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold">{t.title}</h3>
                <p className="mt-1 text-sm text-white/50">By {t.creator_name}</p>
                <p className="mt-3 line-clamp-2 min-h-11 text-sm leading-relaxed text-white/60">{t.description}</p>
                <div className="mt-5 flex flex-wrap gap-2">{t.tags.slice(0,3).map((tag) => <span key={tag} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-white/60">#{tag}</span>)}</div>
              </div>
            </Link>)}
          </div>
        ) : <div className="flex min-h-72 flex-col items-center justify-center rounded-[20px] border border-dashed border-white/15 px-6 text-center">
          <Sparkles className="size-9 text-[#98b3ff]" strokeWidth={1.3} />
          <h3 className="mt-5 font-display text-2xl font-semibold">{templates.length ? "No matching templates" : "Be the first to share an edit"}</h3>
          <p className="mt-2 max-w-md text-sm text-white/50">{templates.length ? "Try another keyword or filter." : "Community is ready for its first real creator template — no fake listings, just real work."}</p>
          <Link href={templates.length ? "/community" : "/community/new"} className="mt-6 rounded-full border border-white/25 px-5 py-2.5 text-sm hover:border-white/70">{templates.length ? "Clear filters" : "Create a template"}</Link>
        </div>}
      </section>
    </div>
  );
}
