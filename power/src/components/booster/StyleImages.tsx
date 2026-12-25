"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";

export interface StyleImageItem {
  id: string;
  kind: "brand" | "reference";
  filename: string;
  mime: string;
}

const RASTER = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 2400;

/** Large photos are scaled down in the browser before upload (logos and transparency are kept as PNG/WebP). */
async function prepare(file: File): Promise<File> {
  if (!RASTER.includes(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, type === "image/jpeg" ? ".jpg" : ".webp"), { type });
  } catch {
    return file;
  }
}

/** Upload, preview and remove style test images. Stored in the database, so it works without file storage. */
export function StyleImages({
  projectId,
  kind,
  initial = [],
  onChange,
  label,
  hint,
  readOnly,
}: {
  projectId: string;
  kind: "brand" | "reference";
  initial?: StyleImageItem[];
  onChange?: (count: number) => void;
  label: string;
  hint: string;
  readOnly?: boolean;
}) {
  const [images, setImages] = useState<StyleImageItem[]>(initial.filter((i) => i.kind === kind));
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initial.length) return;
    fetch(`/api/booster/${projectId}/images`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setImages((d.images as StyleImageItem[]).filter((i) => i.kind === kind)))
      .catch(() => null);
  }, [projectId, kind, initial.length]);

  useEffect(() => onChange?.(images.length), [images.length, onChange]);

  const upload = async (files: FileList | File[]) => {
    setError(null);
    for (const raw of Array.from(files)) {
      if (!raw.type.startsWith("image/")) {
        setError(`${raw.name} isn't an image.`);
        continue;
      }
      setBusy((n) => n + 1);
      const file = await prepare(raw);
      const body = new FormData();
      body.append("file", file);
      body.append("kind", kind);
      const r = await fetch(`/api/booster/${projectId}/images`, { method: "POST", body }).catch(() => null);
      const d = await r?.json().catch(() => null);
      setBusy((n) => n - 1);
      if (!r?.ok) {
        setError(d?.error ?? `Couldn't upload ${raw.name}. Try again.`);
        continue;
      }
      setImages((d.images as StyleImageItem[]).filter((i) => i.kind === kind));
    }
  };

  const remove = async (imageId: string) => {
    const prev = images;
    setImages(images.filter((i) => i.id !== imageId));
    const r = await fetch(`/api/booster/${projectId}/images/${imageId}`, { method: "DELETE" }).catch(() => null);
    if (!r?.ok) {
      setImages(prev);
      setError("Couldn't remove that image.");
    }
  };

  return (
    <div>
      {!readOnly && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed px-6 py-8 text-center transition ${over ? "border-crimson bg-crimson/5" : "border-line bg-paper hover:border-ink/30 hover:bg-white"}`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}</span>
          <span className="text-[14.5px] font-semibold">{busy ? `Uploading ${busy} image${busy === 1 ? "" : "s"}…` : label}</span>
          <span className="text-[12.5px] text-stone">{hint}</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.heic,.heif"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void upload(e.target.files);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="mt-2 text-[12.5px] text-crimson">
          {error}
        </p>
      )}
      {images.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {images.map((img) => (
            <li key={img.id} className="group relative overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#f2f2f2_0_25%,#fff_0_50%)] [background-size:16px_16px] hairline">
              <a href={`/api/booster/${projectId}/images/${img.id}`} target="_blank" rel="noreferrer" className="block aspect-square" title={img.filename}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/booster/${projectId}/images/${img.id}`} alt={img.filename} loading="lazy" className="h-full w-full object-contain p-2" />
              </a>
              {!readOnly && (
                <button type="button" onClick={() => remove(img.id)} aria-label={`Remove ${img.filename}`} className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-ink/80 text-white opacity-90 transition hover:bg-crimson">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
