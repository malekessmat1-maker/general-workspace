"use client";

import { useEffect, useState } from "react";
import { upload as blobUpload } from "@vercel/blob/client";
import { ASSET_ACCEPT, MAX_ASSET_BYTES } from "@/lib/storage/config";

type Asset = { key: string; name: string; size: number; uploadedAt: string };

/** Owner-only library: uploaded assets are reusable in the interface, but not yet wired to video rendering. */
export function AssetLibrary({ onClose, onUse }: { onClose: () => void; onUse: (name: string) => void }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      const r = await fetch("/api/assets", { cache: "no-store" });
      const data = await r.json() as { assets?: Asset[]; notice?: string; error?: string };
      if (!r.ok) throw Error(data.error ?? "Unable to list assets.");
      setAssets(data.assets ?? []);
      if (data.notice) setNotice(data.notice);
    } catch (err) { setNotice((err as Error).message); }
  }
  useEffect(() => { void refresh(); }, []);

  async function addAsset(file: File) {
    if (file.size > MAX_ASSET_BYTES) { setNotice("Maximum asset size is 150 MB."); return; }
    setBusy(true);
    setNotice("");
    try {
      const r = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, size: file.size, contentType: file.type, purpose: "asset" }) });
      const d = await r.json() as { driver?: string; key?: string; contentType?: string; target?: { url: string; headers: Record<string, string> }; error?: string };
      if (!r.ok || !d.key) throw Error(d.error ?? "Upload could not be started.");
      if (d.driver === "blob") {
        await blobUpload(d.key, file, { access: "private", handleUploadUrl: "/api/uploads/blob", contentType: d.contentType,
          multipart: file.size > 100 * 1024 * 1024 });
      } else if (d.target) {
        const res = await fetch(d.target.url, { method: "PUT", headers: d.target.headers, body: file });
        if (!res.ok) throw Error(`Upload failed (${res.status}).`);
      } else throw Error("No upload destination was returned.");
      setNotice("Asset uploaded.");
      await refresh();
    } catch (err) { setNotice((err as Error).message); }
    finally { setBusy(false); }
  }

  return <section aria-label="Personal asset library" className="mb-3 rounded-2xl border border-line bg-raised p-4">
    <div className="flex items-start justify-between gap-4">
      <div><p className="font-medium">My assets</p><p className="mt-1 text-xs text-muted">Store logos, footage, images and sound packs to reuse in future projects.</p></div>
      <button type="button" onClick={onClose} className="text-xs text-muted underline">Close</button>
    </div>
    <label className="mt-4 block cursor-pointer rounded-xl border border-dashed border-line-strong px-4 py-3 text-center text-xs text-ink-2 hover:bg-surface">
      {busy ? "Uploading..." : "Add an asset (PNG, JPEG, WebP, MP3, WAV, OGG, MP4, MOV, WebM)"}
      <input type="file" accept={ASSET_ACCEPT} disabled={busy} className="sr-only" onChange={(e) => { const f=e.target.files?.[0]; e.target.value=""; if(f) void addAsset(f); }} />
    </label>
    {notice && <p role="status" className="mt-2 text-xs text-muted">{notice}</p>}
    <ul className="mt-3 max-h-52 space-y-1 overflow-y-auto">
      {assets.map(a => <li key={a.key} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-xs">
        <span className="min-w-0 truncate">{a.name}</span>
        <button type="button" className="shrink-0 text-accent-ink underline" onClick={()=>onUse(a.name)}>Reference</button>
      </li>)}
      {!assets.length && <li className="text-xs text-muted">No saved assets yet.</li>}
    </ul>
    <p className="mt-3 text-[11px] text-muted">Asset selection currently adds a named reference to your prompt. Directly inserting assets into the renderer is coming later.</p>
  </section>;
}
