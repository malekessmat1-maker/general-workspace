"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Film, ImagePlus, Loader2, LockKeyhole, UploadCloud } from "lucide-react";
import { DnaDrop } from "@/components/creators/DnaDrop";
import { useDnaLibrary } from "@/components/creators/useDnaLibrary";
import { CATEGORIES } from "@/lib/community";
import { dnaProblems, type Dna } from "@/lib/dna";
import { supabaseBrowser } from "@/lib/supabase/client";

async function uploadPreview(file: File, kind: "thumbnail" | "preview"): Promise<string> {
  const accepted = kind === "thumbnail" ? ["image/png","image/jpeg","image/webp"] : ["video/mp4","video/webm"];
  if (!accepted.includes(file.type)) throw new Error("Unsupported preview format.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Previews must be under 25 MB.");
  const client = supabaseBrowser();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again.");
  const extension = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
  const path = auth.user.id + "/" + crypto.randomUUID() + "-" + kind + "." + extension;
  const { error } = await client.storage.from("community-previews").upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return client.storage.from("community-previews").getPublicUrl(path).data.publicUrl;
}

export function PublishForm({ defaultCreatorName }: { defaultCreatorName: string }) {
  const router = useRouter();
  const library = useDnaLibrary();
  const [dna, setDna] = useState<Dna | null>(null);
  const [selected, setSelected] = useState("");
  const [title, setTitle] = useState("");
  const [creatorName, setCreatorName] = useState(defaultCreatorName);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Motion graphics");
  const [tags, setTags] = useState("");
  const [price, setPrice] = useState("0");
  const [paid, setPaid] = useState(false);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [preview, setPreview] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!thumbnail) return;
    const next = URL.createObjectURL(thumbnail);
    setThumbnailPreview(next);
    return () => URL.revokeObjectURL(next);
  }, [thumbnail]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const choose = (id: string) => {
    setSelected(id);
    const picked = library.entries.find((e) => e.dna.id === id)?.dna ?? null;
    setDna(picked);
    if (picked && !title) setTitle(picked.name);
  };
  const loaded = (loadedDna: Dna) => {
    setDna(loadedDna);
    setSelected("");
    if (!title) setTitle(loadedDna.name);
  };

  async function publish(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!dna) return setError("Choose an Era DNA profile or import your PDF.");
    if (dnaProblems(dna).length) return setError("Complete your DNA profile before publishing: " + dnaProblems(dna).join(" "));
    const cents = paid ? Math.round(Number(price) * 100) : 0;
    if (paid && (!Number.isFinite(cents) || cents < 300 || cents > 100000)) return setError("Paid templates must cost between $3 and $1,000.");
    setBusy(true);
    try {
      const [thumbnailUrl, previewVideoUrl] = await Promise.all([
        thumbnail ? uploadPreview(thumbnail, "thumbnail") : Promise.resolve(null),
        preview ? uploadPreview(preview, "preview") : Promise.resolve(null),
      ]);
      const res = await fetch("/api/community/templates", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dna, title, description, category, creatorName,
          priceCents: cents, tags: tags.split(",").map((x) => x.trim()).filter(Boolean).slice(0,8),
          thumbnailUrl, previewVideoUrl,
        }),
      });
      const data = await res.json() as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Could not publish template.");
      router.push("/community/" + data.id);
      router.refresh();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  const field = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.045] px-4 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#8FB0FF]";
  return <div data-dark-stage className="creators min-h-screen bg-[#0c0d11] text-white">
    <div className="container-era max-w-5xl pb-24 pt-12">
      <Link href="/community" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white"><ArrowLeft className="size-4" /> Back to Community</Link>
      <div className="mt-10 border-b border-white/10 pb-9">
        <p className="font-mono text-[11px] tracking-[.2em] text-[#98b3ff]">COMMUNITY / CREATE</p>
        <h1 className="mt-4 font-display text-[clamp(3rem,7vw,5.8rem)] font-semibold leading-none tracking-[-.05em]">Share your editing DNA.</h1>
        <p className="mt-5 max-w-2xl text-white/55">Give your best editing style a home. Upload a thumbnail or preview video, choose whether it is free or paid, and publish it for other creators.</p>
      </div>
      <form onSubmit={(e) => void publish(e)} className="mt-10 grid gap-12 lg:grid-cols-[1fr_330px]">
        <div className="space-y-9">
          <section className="space-y-4"><h2 className="font-display text-2xl font-semibold">01 / Import your DNA</h2>
            <p className="text-sm text-white/50">A template contains your saved DNA profile, including your editing preferences and reference notes.</p>
            <label className="block text-sm text-white/70" htmlFor="existing-dna">My saved DNA profiles</label>
            <select id="existing-dna" className={field} value={selected} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose from your library…</option>
              {library.entries.map((e) => <option key={e.dna.id} value={e.dna.id}>{e.dna.name} ({e.where})</option>)}
            </select>
            <div className="text-center text-xs uppercase tracking-widest text-white/30">or import a PDF</div>
            <DnaDrop compact onLoaded={loaded} />
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 px-4 py-3 text-sm">
              {dna ? <span className="flex items-center gap-2 text-[#a4baff]"><CheckCircle2 className="size-4" /> {dna.name} selected</span> : <span className="text-white/40">No DNA selected</span>}
              <Link href="/creators/dna" className="text-white/80 underline underline-offset-4">Build DNA</Link>
            </div>
          </section>
          <section className="space-y-4"><h2 className="font-display text-2xl font-semibold">02 / Present your template</h2>
            <label className="block text-sm text-white/75">Template name<input required minLength={3} maxLength={90} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Precision Cuts — Editorial Motion" className={"mt-2 " + field} /></label>
            <label className="block text-sm text-white/75">Creator name<input required minLength={2} maxLength={70} value={creatorName} onChange={(e) => setCreatorName(e.target.value)} className={"mt-2 " + field} /></label>
            <label className="block text-sm text-white/75">Editing style<select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className={"mt-2 " + field}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block text-sm text-white/75">Description<textarea required minLength={20} maxLength={1200} rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What makes this edit feel like you? Describe your cuts, motion, pacing, compositions and best use cases." className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.045] p-4 text-sm outline-none placeholder:text-white/35 focus:border-[#8FB0FF]" /></label>
            <label className="block text-sm text-white/75">Style keywords <span className="text-white/35">(comma-separated)</span><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="kinetic typography, fast cuts, luxury" className={"mt-2 " + field} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.025] p-4 text-center hover:border-[#8FB0FF]"><ImagePlus className="size-6 text-[#8FB0FF]" /><span className="text-sm font-medium">{thumbnail ? thumbnail.name : "Upload thumbnail"}</span><span className="text-xs text-white/35">PNG, JPEG, WebP · 25 MB max</span><input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)} /></label>
              <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.025] p-4 text-center hover:border-[#8FB0FF]"><Film className="size-6 text-[#8FB0FF]" /><span className="text-sm font-medium">{preview ? preview.name : "Upload preview video"}</span><span className="text-xs text-white/35">MP4, WebM · 25 MB max</span><input type="file" accept="video/mp4,video/webm" className="sr-only" onChange={(e) => setPreview(e.target.files?.[0] ?? null)} /></label>
            </div>
          </section>
          <section className="space-y-5"><h2 className="font-display text-2xl font-semibold">03 / Set your price</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setPaid(false)} className={"rounded-2xl border p-5 text-left " + (!paid ? "border-[#8FB0FF] bg-[#3B6CFF]/15" : "border-white/15")}><p className="font-semibold">Free template</p><p className="mt-2 text-sm text-white/50">Anyone signed in can save and use it.</p></button>
              <button type="button" onClick={() => setPaid(true)} className={"rounded-2xl border p-5 text-left " + (paid ? "border-[#8FB0FF] bg-[#3B6CFF]/15" : "border-white/15")}><p className="font-semibold">Paid template</p><p className="mt-2 text-sm text-white/50">You keep 90% of each verified sale.</p></button>
            </div>
            {paid && <label className="block text-sm text-white/70">Your template price in USD<input type="number" min="3" max="1000" step=".01" value={price} onChange={(e) => setPrice(e.target.value)} className={"mt-2 " + field} /><span className="mt-2 block text-xs text-white/45">Era retains 10% of the sale price. Paid checkout opens once a supported processor is configured.</span></label>}
          </section>
          {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
          <button disabled={busy || !dna} type="submit" className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#3B6CFF] px-6 font-semibold text-white disabled:opacity-45">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <UploadCloud className="size-5" />} {busy ? "Publishing…" : "Publish template"} <ArrowUpRight className="size-4" />
          </button>
        </div>
        <aside><div className="sticky top-24 rounded-[22px] border border-white/15 bg-[#171820] p-6">
          <p className="font-mono text-[11px] tracking-[.2em] text-[#98b3ff]">LISTING PREVIEW</p>
          <div className="mt-5 flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl bg-[#22283c]">
            {thumbnailPreview ? <img alt="Thumbnail preview" src={thumbnailPreview} className="size-full object-cover" /> : <ImagePlus className="size-10 text-white/25" />}
          </div>
          <p className="mt-5 text-xs uppercase tracking-widest text-[#98b3ff]">{category}</p>
          <h3 className="mt-2 font-display text-2xl font-semibold">{title || "Your template title"}</h3>
          <p className="mt-2 text-sm text-white/50">By {creatorName || "Creator"}</p>
          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-5"><span className="text-sm text-white/50">Price</span><span className="text-xl font-semibold">{paid ? "$" + (Number(price) || 0).toFixed(2) : "Free"}</span></div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-white/40"><LockKeyhole className="size-4 shrink-0" /> Paid DNA stays private until verified purchase. Only your listing details and preview media are public.</p>
        </div></aside>
      </form>
    </div>
  </div>;
}
