"use client";

import { useEffect, useRef, useState } from "react";
import { Clapperboard, ImagePlus, Loader2, Lock, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { uploadReferenceImage } from "@/lib/upload-footage";
import type { ExtraFootageItem, PhotoItem } from "@/lib/video-analysis";
import { humanError } from "@/lib/ui/human-error";

/** What GET /api/premium/shots?availability=1 answers (lib/premium/routes.ts). */
export type PremiumAvailability = {
  available: true;
  tiers: {
    id: "premium" | "ultra";
    label: string;
    hint: string;
    audio: boolean;
    aspects: string[];
    allowed: boolean;
    upgrade: string | null;
    durations: { seconds: number; credits: number }[];
  }[];
  maxPromptChars: number;
  /** Whether a start image can be used (Era has storage). */
  startImage: boolean;
  maxStartImageBytes: number;
  presets: { id: string; label: string; hint: string; maxPromptChars: number }[];
  templates: { id: string; label: string; hint: string; aspect: string; durationS: number; tier: "premium" | "ultra"; preset: string | null; scaffold: string }[];
};

const IMAGE_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** A start image: one of the photos already added to the prompt, or a new file. */
type StartImage = { source: "photo"; id: string; file: File; preview: string } | { source: "file"; id: string; file: File; preview: string };

/** Photos with real bytes in a type a shot can start from (AI-generated ones are links, not files). */
function usablePhotos(photos: PhotoItem[], maxBytes: number) {
  return photos.filter((p) => p.file.size > 0 && p.file.size <= maxBytes && p.file.type in IMAGE_EXT);
}

type Shot = { id: string; status: "preparing" | "running" | "succeeded" | "failed"; error: string | null; refunded: boolean; fileUrl: string | null; resultKey: string | null; durationS: number; tierLabel: string };

/** Asks the server once whether premium AI video is on for this customer (404 = off: nothing shows). */
export async function fetchPremiumAvailability(): Promise<PremiumAvailability | null> {
  try {
    const res = await fetch("/api/premium/shots?availability=1", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as PremiumAvailability;
    return data?.available === true && Array.isArray(data.tiers) ? data : null;
  } catch {
    return null;
  }
}

const POLL_MS = 4_000;

/**
 * A compact panel for one premium AI video shot: describe it, pick the quality, length and shape, see the price, confirm.
 * It then follows the shot and, when it's ready, adds the video to the extra footage.
 */
export function PremiumShotPanel({ availability, dark, photos = [], onAdd, onClose }: {
  availability: PremiumAvailability;
  dark: boolean;
  /** The photos already added in the assets bar: any of them can be the start image. */
  photos?: PhotoItem[];
  onAdd: (item: ExtraFootageItem) => void;
  onClose: () => void;
}) {
  const firstAllowed = availability.tiers.find((t) => t.allowed) ?? availability.tiers[0];
  const [prompt, setPrompt] = useState("");
  const [tierId, setTierId] = useState(firstAllowed.id);
  const tier = availability.tiers.find((t) => t.id === tierId) ?? firstAllowed;
  const [seconds, setSeconds] = useState(tier.durations[0]?.seconds ?? 5);
  const [aspect, setAspect] = useState("9:16");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [image, setImage] = useState<StartImage | null>(null);
  /** Storage keys of start images already uploaded (by StartImage.id), so a retry doesn't upload again. */
  const uploaded = useRef(new Map<string, string>());
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const duration = tier.durations.find((d) => d.seconds === seconds) ?? tier.durations[0];
  const preset = availability.presets?.find((p) => p.id === presetId) ?? null;
  const maxChars = preset?.maxPromptChars ?? availability.maxPromptChars;
  const imagePhotos = availability.startImage ? usablePhotos(photos, availability.maxStartImageBytes) : [];
  const working = busy || (shot !== null && (shot.status === "preparing" || shot.status === "running"));

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function pickTier(id: "premium" | "ultra") {
    const t = availability.tiers.find((x) => x.id === id);
    if (!t || !t.allowed || working) return;
    setTierId(id);
    if (!t.durations.some((d) => d.seconds === seconds)) setSeconds(t.durations[0].seconds);
    if (!t.aspects.includes(aspect)) setAspect(t.aspects[0]);
  }

  function pickTemplate(id: string | null) {
    if (working) return;
    setTemplateId(id);
    const t = availability.templates?.find((x) => x.id === id);
    if (!t) return;
    const tierInfo = availability.tiers.find((x) => x.id === t.tier);
    const nextTier = tierInfo?.allowed ? tierInfo : tier;
    setTierId(nextTier.id);
    setSeconds(nextTier.durations.some((d) => d.seconds === t.durationS) ? t.durationS : nextTier.durations[0].seconds);
    setAspect(nextTier.aspects.includes(t.aspect) ? t.aspect : nextTier.aspects[0]);
    setPresetId(t.preset);
    const room = availability.presets?.find((p) => p.id === t.preset)?.maxPromptChars ?? availability.maxPromptChars;
    if (!prompt.trim()) setPrompt(t.scaffold.slice(0, room));
  }

  function pickPreset(id: string | null) {
    if (working) return;
    setPresetId(id);
    const room = availability.presets?.find((p) => p.id === id)?.maxPromptChars ?? availability.maxPromptChars;
    setPrompt((p) => p.slice(0, room));
  }

  function pickPhoto(p: PhotoItem) {
    if (working) return;
    setImage((cur) => (cur?.source === "photo" && cur.id === p.id ? null : { source: "photo", id: p.id, file: p.file, preview: p.dataUrl }));
  }

  function pickFile(file: File | undefined) {
    if (!file || working) return;
    setError(null);
    if (!(file.type in IMAGE_EXT)) return setError("Start images must be JPG, PNG or WebP.");
    if (file.size > availability.maxStartImageBytes) return setError(`Start images can be up to ${Math.round(availability.maxStartImageBytes / 1024 / 1024)} MB.`);
    const id = `file-${file.name}-${file.size}-${file.lastModified}`;
    setImage({ source: "file", id, file, preview: URL.createObjectURL(file) });
  }

  useEffect(() => () => {
    if (image?.source === "file") URL.revokeObjectURL(image.preview);
  }, [image]);

  /** Uploads the start image with Era's usual upload flow (once) and returns its storage key. */
  async function imageKey(img: StartImage): Promise<string> {
    const known = uploaded.current.get(img.id);
    if (known) return known;
    // the upload route types references by extension: name the file after its real type
    const file = new File([img.file], `start-image.${IMAGE_EXT[img.file.type] ?? "jpg"}`, { type: img.file.type });
    setUploading(true);
    try {
      const key = await uploadReferenceImage(file);
      uploaded.current.set(img.id, key);
      return key;
    } finally {
      setUploading(false);
    }
  }

  async function addToFootage(s: Shot) {
    if (!s.fileUrl) return;
    try {
      const res = await fetch(s.fileUrl);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const name = `${s.tierLabel} shot ${s.id.slice(0, 6)}.mp4`;
      onAdd({ id: `shot-${s.id}`, file: new File([blob], name, { type: "video/mp4" }), name, durationSec: s.durationS, uploadedKey: s.resultKey ?? undefined });
      onClose();
    } catch {
      setError("The video is ready but couldn't be loaded. Try again in a moment.");
    }
  }

  function follow(id: string) {
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/premium/shots/${id}`, { cache: "no-store" });
        const data = (await res.json()) as { shot?: Shot; error?: string };
        if (!res.ok || !data.shot) throw new Error(data.error);
        setShot(data.shot);
        if (data.shot.status === "succeeded") return void addToFootage(data.shot);
        if (data.shot.status === "failed") return setError(data.shot.error ?? "This video couldn't be made. Your credits were returned.");
      } catch {
        // a passing network problem: keep following
      }
      follow(id);
    }, POLL_MS);
  }

  async function start() {
    const text = prompt.trim();
    if (!text || working || !tier.allowed) return;
    setError(null);
    setBusy(true);
    try {
      let key: string | null = null;
      if (image) {
        try {
          key = await imageKey(image);
        } catch (e) {
          setError(humanError(e, "The photo couldn't be uploaded. Please try again."));
          return;
        }
      }
      const res = await fetch("/api/premium/shots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, tier: tier.id, durationS: duration.seconds, aspect, imageKey: key, preset: presetId, template: templateId, requestId: crypto.randomUUID() }),
      });
      const data = (await res.json().catch(() => ({}))) as { shot?: Shot; error?: string };
      if (!res.ok || !data.shot) {
        setError(data.error ?? "This video couldn't be started. Please try again.");
        return;
      }
      setShot(data.shot);
      follow(data.shot.id);
    } catch {
      setError("Couldn't reach Era. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const chip = (active: boolean, disabled = false) =>
    cn(
      "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      active ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]" : dark ? "border-white/15 text-white/75 hover:border-white/30" : "border-line text-ink-2 hover:border-line-strong",
      disabled && "hover:border-current",
    );

  return (
    <div
      role="dialog"
      aria-label="Premium AI video"
      className={cn("flex flex-col gap-2.5 rounded-xl border p-3 text-xs shadow-md", dark ? "border-white/15 bg-[#16161a] text-white" : "border-line-strong bg-raised text-ink")}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <Clapperboard className="size-4 text-[#ff5a1f]" aria-hidden />
          <span>Premium AI video</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 opacity-60 hover:opacity-100">
          <X className="size-3.5" />
        </button>
      </div>

      {(availability.templates?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Template">
          <span className={cn("font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Template</span>
          {availability.templates.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={t.id === templateId} disabled={working} onClick={() => pickTemplate(t.id === templateId ? null : t.id)} className={chip(t.id === templateId)} title={t.hint}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value.slice(0, maxChars))}
        disabled={working}
        rows={3}
        placeholder="Describe the shot: subject, action, setting, camera move, light…"
        className={cn("w-full resize-none rounded-lg border px-3 py-2 text-xs focus:border-[#ff5a1f] focus:outline-none", dark ? "border-white/10 bg-black/40 placeholder-white/40" : "border-line bg-bg")}
      />

      {(availability.presets?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Camera move">
          <span className={cn("font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Camera</span>
          {availability.presets.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === presetId} disabled={working} onClick={() => pickPreset(p.id === presetId ? null : p.id)} className={chip(p.id === presetId)} title={p.hint}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      {availability.startImage && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Start image</span>
          {imagePhotos.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={working}
              onClick={() => pickPhoto(p)}
              aria-pressed={image?.source === "photo" && image.id === p.id}
              title={p.name}
              className={cn("size-8 overflow-hidden rounded border-2 disabled:opacity-50", image?.source === "photo" && image.id === p.id ? "border-[#ff5a1f]" : "border-transparent")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.dataUrl} alt={p.name} className="size-full object-cover" />
            </button>
          ))}
          {image?.source === "file" && (
            <span className="size-8 overflow-hidden rounded border-2 border-[#ff5a1f]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.preview} alt="Start image" className="size-full object-cover" />
            </span>
          )}
          <button type="button" disabled={working} onClick={() => fileInput.current?.click()} className={chip(false)}>
            <ImagePlus className="mr-1 inline size-3" aria-hidden />
            Choose image
          </button>
          {image && (
            <button type="button" disabled={working} onClick={() => setImage(null)} className={chip(false)}>
              No image
            </button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Quality">
        <div className="flex flex-wrap gap-1.5">
          {availability.tiers.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={t.id === tier.id} disabled={!t.allowed || working} onClick={() => pickTier(t.id)} className={chip(t.id === tier.id, !t.allowed)} title={t.hint}>
              {!t.allowed && <Lock className="mr-1 inline size-3" aria-hidden />}
              {t.label}
              {t.audio ? " · with sound" : ""}
            </button>
          ))}
        </div>
        {availability.tiers.filter((t) => !t.allowed && t.upgrade).map((t) => (
          <p key={t.id} className={cn("text-[11px]", dark ? "text-white/55" : "text-muted")}>
            {t.upgrade}
          </p>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn("font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Length</span>
        {tier.durations.map((d) => (
          <button key={d.seconds} type="button" disabled={working} onClick={() => setSeconds(d.seconds)} className={chip(d.seconds === duration.seconds)}>
            {d.seconds} s
          </button>
        ))}
        <span className={cn("ml-2 font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Shape</span>
        {image ? (
          <span className={cn("text-[11px]", dark ? "text-white/70" : "text-muted")}>Follows your image</span>
        ) : (
          tier.aspects.map((a) => (
            <button key={a} type="button" disabled={working} onClick={() => setAspect(a)} className={chip(a === aspect)}>
              {a}
            </button>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cn("text-[11px]", dark ? "text-white/70" : "text-muted")}>
          {uploading ? "Uploading your image…" : shot && working ? "Making your video… this takes a few minutes. You can keep editing." : `Costs ${duration.credits.toLocaleString("en-US")} credits. Refunded if it fails.`}
        </span>
        <button
          type="button"
          disabled={working || !prompt.trim() || !tier.allowed}
          onClick={() => void start()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ff5a1f] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {working ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
          <span>{working ? "Making…" : `Make video · ${duration.credits.toLocaleString("en-US")} credits`}</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
