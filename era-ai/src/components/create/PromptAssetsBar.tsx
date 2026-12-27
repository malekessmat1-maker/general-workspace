"use client";

import { VOICE_LIBRARY, voiceLabel } from "@/lib/voice/library";
import { useEffect, useRef, useState } from "react";
import { Check, Clapperboard, Film, ImagePlus, Loader2, Paperclip, Plus, Sparkles, Volume2, Wand2, X, ChevronDown } from "lucide-react";
import type { EffortTier } from "@/lib/claude/models";
import { cn } from "@/lib/cn";
import { CREDIT_TENTHS, displayCredits } from "@/lib/claude/credits";
import { ACCEPT_ATTRIBUTE, REFERENCE_ACCEPT, SFX_ACCEPT, resolveVideoType } from "@/lib/storage/config";
import { MAX_BROLL } from "@/lib/claude/broll";
import {
  analyzeReferenceVideo,
  fileToCompactDataUrl,
  type ExtraFootageItem,
  type PhotoItem,
  type ReferenceVideoAnalysis,
} from "@/lib/video-analysis";
import { SFX_PACK_OPTIONS } from "./EraBot";
import { PremiumShotPanel, fetchPremiumAvailability, type PremiumAvailability } from "./PremiumShotPanel";

export const EFFORT_OPTIONS: readonly { id: EffortTier; label: string; modelLabel: string; cost: string; hint: string }[] = [
  { id: "lite", label: "Lite", modelLabel: "VIVI Fast", cost: `${displayCredits(CREDIT_TENTHS.export)} cr`, hint: "Fastest — captions, quick cuts & simple edits" },
  { id: "medium", label: "Medium", modelLabel: "VIVI Balanced", cost: `${displayCredits(CREDIT_TENTHS.export)} cr`, hint: "Balanced — standard motion graphics & retention edits" },
  { id: "high", label: "High", modelLabel: "VIVI Pro", cost: `${displayCredits(CREDIT_TENTHS.opusExport)} cr`, hint: "VIVI Pro — complex multi-scene direction & heavy motion" },
] as const;

export type PromptAssetsBarProps = {
  /** False for a signed-out visitor (or while the account is loading): account-only lookups are skipped. */
  signedIn?: boolean;
  effort: EffortTier;
  onEffortChange: (tier: EffortTier) => void;
  photos: PhotoItem[];
  onPhotosChange: (photos: PhotoItem[]) => void;
  extraFootage: ExtraFootageItem[];
  onExtraFootageChange: (clips: ExtraFootageItem[]) => void;
  referenceAnalysis: ReferenceVideoAnalysis | null;
  onReferenceAnalysisChange: (ref: ReferenceVideoAnalysis | null) => void;
  sfxPack: string;
  onSfxPackChange: (pack: string) => void;
  customSfxName: string | null;
  onCustomSfxChange: (file: File | null) => void;
  dark?: boolean;
  compact?: boolean;
  /** Leave the effort tier out of the row (it lives in the Options panel instead: EffortSelect). */
  hideEffort?: boolean;
  /** Puts "Upload files" (your clips, photos, SFX) first in the "+" menu. */
  onUploadFiles?: () => void;
  uploadLabel?: string;
};

export function PromptAssetsBar({
  effort,
  onEffortChange,
  photos,
  onPhotosChange,
  extraFootage,
  onExtraFootageChange,
  referenceAnalysis,
  onReferenceAnalysisChange,
  sfxPack,
  onSfxPackChange,
  customSfxName,
  onCustomSfxChange,
  dark = false,
  hideEffort = false,
  compact = false,
  onUploadFiles,
  uploadLabel = "Upload files",
  signedIn = true,
}: PromptAssetsBarProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const extraVideoInputRef = useRef<HTMLInputElement>(null);
  const refVideoInputRef = useRef<HTMLInputElement>(null);
  const sfxInputRef = useRef<HTMLInputElement>(null);
  const [analyzingRef, setAnalyzingRef] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [aiImageOpen, setAiImageOpen] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState("");
  const [generatingAiImage, setGeneratingAiImage] = useState(false);
  const [voiceoverOpen, setVoiceoverOpen] = useState(false);
  const [voiceoverText, setVoiceoverText] = useState("");
  const [voiceoverPersona, setVoiceoverPersona] = useState("nova");
  const [generatingVoiceover, setGeneratingVoiceover] = useState(false);
  const [shortFilmOpen, setShortFilmOpen] = useState(false);
  const [shortFilmPrompt, setShortFilmPrompt] = useState("");
  const [shortFilmGenre, setShortFilmGenre] = useState<"sci-fi" | "cyberpunk" | "noir" | "fantasy" | "documentary" | "drama" | "action">("sci-fi");
  const [shortFilmAspect, setShortFilmAspect] = useState<"16:9" | "9:16">("16:9");
  const [shortFilmVoice, setShortFilmVoice] = useState("orion");
  const [generatingShortFilm, setGeneratingShortFilm] = useState(false);
  const [generatedVoiceover, setGeneratedVoiceover] = useState<{
    audioUrl: string;
    voiceLabel: string;
    duration: number;
    text: string;
  } | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);
  // Premium AI video: offered only when the server says it's on for this customer (otherwise its routes answer 404).
  const [premium, setPremium] = useState<PremiumAvailability | null>(null);
  const [premiumOpen, setPremiumOpen] = useState(false);
  useEffect(() => {
    // Signed out: the route would only answer 401 (a console error on every public page), so don't ask.
    if (!signedIn) return;
    let live = true;
    void fetchPremiumAvailability().then((a) => {
      if (live) setPremium(a);
    });
    return () => {
      live = false;
    };
  }, [signedIn]);
  const premiumFrom = premium ? Math.min(...premium.tiers.flatMap((t) => t.durations.map((d) => d.credits))) : 0;

  const handleGenerateShortFilm = async () => {
    const q = shortFilmPrompt.trim();
    if (!q || generatingShortFilm) return;
    setAssetError(null);
    setGeneratingShortFilm(true);
    try {
      const res = await fetch("/api/generate-short-film", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: q,
          genre: shortFilmGenre,
          aspect: shortFilmAspect,
          voice: shortFilmVoice,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        shots?: { title: string; role: string; visualPrompt: string }[];
        fullNarrationScript?: string;
      };
      if (!res.ok || !data.ok) {
        setAssetError(data.error ?? "Could not generate cinematic short film.");
        return;
      }
      const newPhotos: PhotoItem[] = (data.shots ?? []).map((shot, idx) => ({
        id: `film-shot-${Date.now()}-${idx}`,
        file: new File([], `shot-${idx + 1}.jpg`, { type: "image/jpeg" }),
        name: `${shot.title}: ${shot.role.slice(0, 22)}`,
        dataUrl: `https://image.pollinations.ai/p/${encodeURIComponent(shot.visualPrompt)}?width=${shortFilmAspect === "16:9" ? 1344 : 768}&height=${shortFilmAspect === "16:9" ? 768 : 1344}&nologo=true`,
        role: "use",
      }));
      onPhotosChange([...photos, ...newPhotos]);

      if (data.fullNarrationScript) {
        setVoiceoverText(data.fullNarrationScript);
        setVoiceoverPersona(shortFilmVoice);
        setGeneratedVoiceover({
          audioUrl: "",
          voiceLabel: `Cinema Voice (${shortFilmVoice})`,
          duration: 14,
          text: data.fullNarrationScript,
        });
      }
      onSfxPackChange("cinematic_risers");
      setShortFilmOpen(false);
      setShortFilmPrompt("");
    } catch {
      setAssetError("Could not reach cinematic short film engine.");
    } finally {
      setGeneratingShortFilm(false);
    }
  };

  const handleGenerateFreeVoiceover = async () => {
    const script = voiceoverText.trim();
    if (!script || generatingVoiceover) return;
    setAssetError(null);
    setGeneratingVoiceover(true);
    try {
      const res = await fetch("/api/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, voice: voiceoverPersona }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        audioUrl?: string;
        voiceLabel?: string;
        duration?: number;
        error?: string;
      };
      if (!res.ok || !data.audioUrl) {
        setAssetError(data.error ?? "Could not synthesize voiceover.");
        return;
      }
      setGeneratedVoiceover({
        audioUrl: data.audioUrl,
        voiceLabel: data.voiceLabel ?? "Neural Studio Voice",
        duration: data.duration ?? 4,
        text: script,
      });
      const voFile = new File([], `voiceover-${voiceoverPersona}.mp3`, { type: "audio/mpeg" });
      onCustomSfxChange(voFile);
      onSfxPackChange("whoosh_hit");
      setVoiceoverOpen(false);
    } catch {
      setAssetError("Could not reach free neural voiceover engine.");
    } finally {
      setGeneratingVoiceover(false);
    }
  };

  const handleGenerateFreeAiImage = async () => {
    const q = aiImagePrompt.trim();
    if (!q || generatingAiImage) return;
    setAssetError(null);
    setGeneratingAiImage(true);
    try {
      const res = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userPrompt: q, aspect: "9:16" }),
      });
      const data = (await res.json()) as { success?: boolean; imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        setAssetError(data.error ?? "Could not generate image.");
        return;
      }
      const dummyFile = new File([], `ai-${q.slice(0, 20).replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "image"}.jpg`, {
        type: "image/jpeg",
      });
      onPhotosChange([
        ...photos,
        {
          id: `ai-${Date.now()}`,
          file: dummyFile,
          name: `AI: ${q.slice(0, 24)}`,
          dataUrl: data.imageUrl,
          role: "use",
        },
      ]);
      setAiImagePrompt("");
      setAiImageOpen(false);
    } catch {
      setAssetError("Could not reach free AI image generator.");
    } finally {
      setGeneratingAiImage(false);
    }
  };

  const handleAddPhotos = async (files: FileList | File[]) => {
    setAssetError(null);
    const next: PhotoItem[] = [...photos];
    for (const file of Array.from(files)) {
      if (next.length >= 8) break;
      try {
        const dataUrl = await fileToCompactDataUrl(file);
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          name: file.name,
          dataUrl,
          role: "use",
        });
      } catch {
        setAssetError(`Could not read image "${file.name}".`);
      }
    }
    onPhotosChange(next);
  };

  const handleAddExtraFootage = (files: FileList | File[]) => {
    setAssetError(null);
    const next: ExtraFootageItem[] = [...extraFootage];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_BROLL) break;
      if (!resolveVideoType(file.name, file.type)) continue;
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
      });
    }
    onExtraFootageChange(next);
  };

  const handleReferenceVideo = async (file: File) => {
    setAssetError(null);
    setAnalyzingRef(true);
    try {
      const analysis = await analyzeReferenceVideo(file);
      onReferenceAnalysisChange(analysis);
    } catch {
      setAssetError("Could not analyze reference video. Try an MP4, MOV or WebM file.");
    } finally {
      setAnalyzingRef(false);
    }
  };

  function pickAdd(key: "photo" | "footage" | "ref" | "vo" | "img" | "film" | "premium") {
    setAddMenuOpen(false);
    if (key === "premium") return setPremiumOpen(true);
    if (key === "photo") photoInputRef.current?.click();
    else if (key === "footage") extraVideoInputRef.current?.click();
    else if (key === "ref") refVideoInputRef.current?.click();
    else if (key === "vo") setVoiceoverOpen(true);
    else if (key === "img") setAiImageOpen(true);
    else setShortFilmOpen(true);
  }

  const currentSfxLabel =
    sfxPack === "custom" && customSfxName
      ? `SFX: ${customSfxName}`
      : `SFX: ${SFX_PACK_OPTIONS.find((s) => s.id === sfxPack)?.label ?? "Whoosh & Hits"}`;

  return (
    <div className="space-y-2">
      {/* Hidden file inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept={REFERENCE_ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleAddPhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={extraVideoInputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleAddExtraFootage(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={refVideoInputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleReferenceVideo(f);
          e.target.value = "";
        }}
      />
      <input
        ref={sfxInputRef}
        type="file"
        accept={SFX_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onCustomSfxChange(f);
            onSfxPackChange("custom");
          }
          e.target.value = "";
        }}
      />

      {/* One row: everything you can add sits behind "+", next to the effort tier. */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            aria-expanded={addMenuOpen}
            aria-haspopup="menu"
            aria-label={onUploadFiles ? "Add files, voiceover, SFX and more" : "Add photos, footage, voiceover, SFX and more"}
            title={onUploadFiles ? "Add files, voiceover, SFX and more" : "Add photos, footage, voiceover, SFX and more"}
            className={cn(
              cn("inline-flex items-center justify-center rounded-full border transition-colors", onUploadFiles ? "size-9" : "size-8"),
              addMenuOpen
                ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]"
                : dark
                  ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                  : "border-line bg-bg text-ink-2 hover:border-line-strong",
            )}
          >
            {analyzingRef ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className={cn("size-4 transition-transform", addMenuOpen && "rotate-45")} aria-hidden />}
          </button>

          {addMenuOpen && (
            <>
              <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setAddMenuOpen(false)} />
              <div
                role="menu"
                className={cn(
                  "absolute bottom-full left-0 z-50 mb-2 max-h-[min(70vh,28rem)] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border p-1.5 shadow-2xl",
                  dark ? "border-white/15 bg-[#16161a] text-white" : "border-line-strong bg-raised text-ink",
                )}
              >
                {onUploadFiles && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAddMenuOpen(false);
                        onUploadFiles();
                      }}
                      className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left", dark ? "hover:bg-white/10" : "hover:bg-surface")}
                    >
                      <Paperclip className="size-4 shrink-0 text-[#ff5a1f]" aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{uploadLabel}</span>
                        <span className={cn("block truncate text-[11px]", dark ? "text-white/55" : "text-muted")}>Your clips, photos or SFX — or drop them on the box</span>
                      </span>
                    </button>
                    <div className={cn("my-1 border-t", dark ? "border-white/10" : "border-line")} />
                  </>
                )}
                {(
                  [
                    { key: "photo", icon: ImagePlus, label: "Photo", hint: "Put in the video or use as a reference" },
                    { key: "footage", icon: Film, label: "B-roll footage", hint: "Cutaways, not your main clips" },
                    { key: "ref", icon: Wand2, label: referenceAnalysis ? "Reference video ✓" : "Reference video", hint: "Era learns its style: pace, captions, colours, zooms" },
                    { key: "vo", icon: Volume2, label: generatedVoiceover ? "Voiceover ✓" : "Voiceover", hint: "Free, with word-synced captions" },
                    { key: "img", icon: Sparkles, label: "AI image", hint: "Free, made from a description" },
                    { key: "film", icon: Clapperboard, label: "Cinematic short film", hint: "Free 4-shot story arc" },
                    ...(premium ? [{ key: "premium" as const, icon: Clapperboard, label: "Premium AI video", hint: `A shot made from a description${premium.startImage ? " or a photo" : ""} · from ${premiumFrom} credits` }] : []),
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    onClick={() => pickAdd(item.key)}
                    className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left", dark ? "hover:bg-white/10" : "hover:bg-surface")}
                  >
                    <item.icon className="size-4 shrink-0 text-[#ff5a1f]" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{item.label}</span>
                      <span className={cn("block truncate text-[11px]", dark ? "text-white/55" : "text-muted")}>{item.hint}</span>
                    </span>
                  </button>
                ))}

                <div className={cn("my-1 border-t", dark ? "border-white/10" : "border-line")} />
                <p className={cn("px-2.5 pb-1 pt-1.5 font-mono text-[10px] uppercase", dark ? "text-white/55" : "text-muted")}>Sound effects</p>
                {SFX_PACK_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sfxPack === opt.id}
                    onClick={() => {
                      onSfxPackChange(opt.id);
                      setAddMenuOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs",
                      sfxPack === opt.id ? "bg-[#ff5a1f]/15 text-[#ff5a1f]" : dark ? "hover:bg-white/10" : "hover:bg-surface",
                    )}
                  >
                    <span className="font-medium">{opt.label}</span>
                    {sfxPack === opt.id && <Check className="size-3.5" aria-hidden />}
                  </button>
                ))}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    sfxInputRef.current?.click();
                    setAddMenuOpen(false);
                  }}
                  className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[#ff5a1f] hover:bg-[#ff5a1f]/10"
                >
                  {sfxPack === "custom" && customSfxName ? `Custom: ${customSfxName}` : "Upload your own SFX (.mp3/.wav)"}
                </button>
              </div>
            </>
          )}
        </div>

        {!hideEffort && (
        <div
          className={cn(
            "inline-flex min-w-0 items-center gap-0.5 rounded-full border p-0.5",
            dark ? "border-white/15 bg-white/[0.04]" : "border-line bg-bg",
          )}
          role="radiogroup"
          aria-label="Effort"
        >
          {EFFORT_OPTIONS.map((tier) => {
            const active = effort === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onEffortChange(tier.id)}
                title={`${tier.label} (${tier.modelLabel}, ${tier.cost}) — ${tier.hint}`}
                className={cn(
                  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? tier.id === "high"
                      ? "bg-[#ff5a1f] text-white shadow-sm"
                      : dark
                        ? "bg-white text-[#111113]"
                        : "bg-ink text-bg"
                    : dark
                      ? "text-white/70 hover:text-white"
                      : "text-muted hover:text-ink",
                )}
              >
                {tier.id === "high" && <Sparkles className="size-3" aria-hidden />}
                <span>{tier.label}</span>
                {!compact && <span className={cn("font-mono text-[10px]", active ? "opacity-90" : "opacity-60")}>{tier.cost}</span>}
              </button>
            );
          })}
        </div>
        )}

      </div>

      {premium && premiumOpen && (
        <PremiumShotPanel
          availability={premium}
          dark={dark}
          photos={photos}
          onClose={() => setPremiumOpen(false)}
          onAdd={(item) => onExtraFootageChange([...extraFootage, item].slice(-6))}
        />
      )}

      {/* Zero-Cost Photorealistic Cinematic Short Film Generator Panel */}
      {shortFilmOpen && (
        <div
          className={cn(
            "flex flex-col gap-2 rounded-xl border p-3 text-xs shadow-md",
            dark ? "border-cyan-500/30 bg-[#0B0F19] text-white" : "border-cyan-500/30 bg-cyan-50/50 text-ink",
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-400">
              <Film className="size-4" />
              <span>Cinematic AI Short Film Engine</span>
              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">$0.00 COST</span>
            </div>
            <button
              type="button"
              onClick={() => setShortFilmOpen(false)}
              className="rounded p-1 text-white/50 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={shortFilmPrompt}
              onChange={(e) => setShortFilmPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleGenerateShortFilm();
                }
              }}
              placeholder="Describe your film concept (e.g. 'Cyberpunk Tokyo rain-soaked detective', 'Astronaut monolith discovery on Mars')…"
              className="min-w-[280px] flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-white/40 focus:border-cyan-400 focus:outline-none"
            />

            {/* Genre Selector */}
            <select
              value={shortFilmGenre}
              onChange={(e) => setShortFilmGenre(e.target.value as typeof shortFilmGenre)}
              className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="sci-fi">Sci-Fi (Bioluminescent)</option>
              <option value="cyberpunk">Cyberpunk (Neon Tokyo)</option>
              <option value="noir">Cinematic Noir (35mm B&W)</option>
              <option value="fantasy">Epic Fantasy (Golden Hour)</option>
              <option value="documentary">Nature / Space Doc (70mm)</option>
              <option value="drama">Cinematic Drama (Shallow Depth)</option>
              <option value="action">High-Octane Action</option>
            </select>

            {/* Aspect Ratio Selector */}
            <select
              value={shortFilmAspect}
              onChange={(e) => setShortFilmAspect(e.target.value as typeof shortFilmAspect)}
              className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="16:9">16:9 Cinema Widescreen (2.39:1)</option>
              <option value="9:16">9:16 Mobile Reel</option>
            </select>

            {/* Voice Selector */}
            <select
              value={shortFilmVoice}
              onChange={(e) => setShortFilmVoice(e.target.value)}
              className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              {VOICE_LIBRARY.map((v) => (
                <option key={v.id} value={v.id}>
                  {voiceLabel(v)}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={generatingShortFilm || !shortFilmPrompt.trim()}
              onClick={() => void handleGenerateShortFilm()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-black shadow-lg hover:bg-cyan-400 disabled:opacity-50"
            >
              {generatingShortFilm ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              <span>{generatingShortFilm ? "Directing 4-Shot Film…" : "Generate AI Short Film ($0)"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Zero-Cost AI Image Generator Bar (VIVI Engine -> Free Neural Image Gen) */}
      {aiImageOpen && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-xl border p-2 text-xs",
            dark ? "border-white/15 bg-white/[0.04] text-white" : "border-line bg-bg text-ink",
          )}
        >
          <Sparkles className="size-3.5 shrink-0 text-[#ff5a1f]" />
          <input
            type="text"
            value={aiImagePrompt}
            onChange={(e) => setAiImagePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleGenerateFreeAiImage();
              }
            }}
            placeholder="Describe any image to generate for free with neural enhancement ($0)…"
            className="min-w-[200px] flex-1 bg-transparent px-1 py-0.5 text-xs focus:outline-none"
          />
          <button
            type="button"
            disabled={generatingAiImage || !aiImagePrompt.trim()}
            onClick={() => void handleGenerateFreeAiImage()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#ff5a1f] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            {generatingAiImage ? <Loader2 className="size-3 animate-spin" /> : null}
            <span>{generatingAiImage ? "Generating…" : "Generate Free ($0)"}</span>
          </button>
        </div>
      )}

      {/* Zero-Cost Studio Neural Voiceover Bar */}
      {voiceoverOpen && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-xl border p-2 text-xs",
            dark ? "border-white/15 bg-white/[0.04] text-white" : "border-line bg-bg text-ink",
          )}
        >
          <Volume2 className="size-3.5 shrink-0 text-[#ff5a1f]" />
          <select
            value={voiceoverPersona}
            onChange={(e) => setVoiceoverPersona(e.target.value)}
            className={cn(
              "rounded-lg border px-2 py-1 text-xs font-medium focus:outline-none",
              dark ? "border-white/15 bg-[#16161a] text-white" : "border-line bg-raised text-ink",
            )}
          >
            {VOICE_LIBRARY.map((v) => (
              <option key={v.id} value={v.id}>
                {voiceLabel(v)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={voiceoverText}
            onFocus={() => void fetch("/api/voice/warm", { method: "POST" }).catch(() => {})}
            onChange={(e) => setVoiceoverText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleGenerateFreeVoiceover();
              }
            }}
            placeholder="Type narration script for free studio voiceover (-14 LUFS + auto word sync)…"
            className="min-w-[200px] flex-1 bg-transparent px-1 py-0.5 text-xs focus:outline-none"
          />
          <button
            type="button"
            disabled={generatingVoiceover || !voiceoverText.trim()}
            onClick={() => void handleGenerateFreeVoiceover()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#ff5a1f] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            {generatingVoiceover ? <Loader2 className="size-3 animate-spin" /> : null}
            <span>{generatingVoiceover ? "Synthesizing…" : "Synthesize Free ($0)"}</span>
          </button>
        </div>
      )}

      {/* Attached Photos, Extra Footage, Voiceover & Reference Video Pills */}
      {(photos.length > 0 || extraFootage.length > 0 || referenceAnalysis || generatedVoiceover || assetError) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {generatedVoiceover && (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[#ff5a1f]/50 bg-[#ff5a1f]/10 px-2.5 py-1 text-xs">
              <Volume2 className="size-3.5 text-[#ff5a1f]" />
              <span className="font-semibold">{generatedVoiceover.voiceLabel}</span>
              <span className="font-mono text-[10px] text-[#ff5a1f]">{generatedVoiceover.duration}s · $0 Neural TTS</span>
              <audio src={generatedVoiceover.audioUrl} controls className="h-6 w-36" />
              <button
                type="button"
                onClick={() => setGeneratedVoiceover(null)}
                aria-label="Remove voiceover"
                className="opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {photos.map((p) => (
            <div
              key={p.id}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg border p-1 pr-2 text-xs",
                dark ? "border-white/15 bg-white/[0.05]" : "border-line bg-bg",
              )}
            >
              <img src={p.dataUrl} alt={p.name} className="size-7 rounded object-cover" />
              <span className="max-w-[110px] truncate font-medium">{p.name}</span>
              <button
                type="button"
                onClick={() =>
                  onPhotosChange(
                    photos.map((item) =>
                      item.id === p.id ? { ...item, role: item.role === "use" ? "reference" : "use" } : item,
                    ),
                  )
                }
                className="rounded bg-[#ff5a1f]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#ff5a1f]"
                title="Click to switch between inserting this photo in the video vs using it as a style reference"
              >
                {p.role === "use" ? "Use in video" : "Style ref"}
              </button>
              <button
                type="button"
                onClick={() => onPhotosChange(photos.filter((item) => item.id !== p.id))}
                aria-label={`Remove ${p.name}`}
                className="opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}

          {extraFootage.map((f) => (
            <div
              key={f.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs",
                dark ? "border-white/15 bg-white/[0.05]" : "border-line bg-bg",
              )}
            >
              <Film className="size-3.5 text-[#ff5a1f]" />
              <span className="max-w-[130px] truncate font-medium">{f.name}</span>
              {f.error ? (
                <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] text-red-400" title={f.error}>Upload failed</span>
              ) : !f.uploadedKey && typeof f.progress === "number" ? (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums opacity-75" aria-live="polite">
                  Uploading {Math.round(f.progress * 100)}%
                </span>
              ) : (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] opacity-75">B-roll</span>
              )}
              <button
                type="button"
                onClick={() => onExtraFootageChange(extraFootage.filter((item) => item.id !== f.id))}
                aria-label={`Remove ${f.name}`}
                className="opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}

          {referenceAnalysis && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#ff5a1f]/50 bg-[#ff5a1f]/10 px-2.5 py-1 text-xs">
              <Wand2 className="size-3.5 text-[#ff5a1f]" />
              <span className="max-w-[140px] truncate font-medium">Reference video: {referenceAnalysis.fileName}</span>
              <span className="font-mono text-[10px] text-[#ff5a1f]">
                {referenceAnalysis.cuts.length} cuts · {referenceAnalysis.avgShotSec}s avg ({referenceAnalysis.pace})
              </span>
              {referenceAnalysis.error ? (
                <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] text-red-400" title={referenceAnalysis.error}>Upload failed</span>
              ) : !referenceAnalysis.uploadedKey && typeof referenceAnalysis.progress === "number" ? (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums opacity-75" aria-live="polite">
                  Uploading {Math.round(referenceAnalysis.progress * 100)}%
                </span>
              ) : referenceAnalysis.uploadedKey ? (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] opacity-75" title="Era's engine learns this video's style for the edit">Style reference</span>
              ) : null}
              <button
                type="button"
                onClick={() => onReferenceAnalysisChange(null)}
                aria-label="Remove reference video"
                className="opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {assetError && <span className="text-xs text-red-400">{assetError}</span>}
        </div>
      )}
    </div>
  );
}

/** The effort tier as one labelled select, for a composer's Options panel. */
export function EffortSelect({ value, onChange, dark = false }: { value: EffortTier; onChange: (tier: EffortTier) => void; dark?: boolean }) {
  return (
    <label className="relative inline-flex shrink-0" title={EFFORT_OPTIONS.find((t) => t.id === value)?.hint}>
      <span className="sr-only">Effort</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as EffortTier)}
        className={cn(
          "h-8 appearance-none rounded-full border pl-3 pr-7 text-xs font-medium",
          dark ? "border-white/15 bg-white/[0.04] text-white/85" : "border-line bg-bg text-ink-2",
        )}
      >
        {EFFORT_OPTIONS.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label} effort · {t.cost}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 opacity-60" aria-hidden />
    </label>
  );
}
