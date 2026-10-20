"use client";

import { useRef, useState } from "react";
import { Film, ImagePlus, Loader2, Sparkles, Volume2, Wand2, X } from "lucide-react";
import type { EffortTier } from "@/lib/claude/models";
import { cn } from "@/lib/cn";
import { ACCEPT_ATTRIBUTE, REFERENCE_ACCEPT, SFX_ACCEPT } from "@/lib/storage/config";
import {
  analyzeReferenceVideo,
  fileToCompactDataUrl,
  type ExtraFootageItem,
  type PhotoItem,
  type ReferenceVideoAnalysis,
} from "@/lib/video-analysis";
import { SFX_PACK_OPTIONS } from "./EraBot";

export const EFFORT_OPTIONS: readonly { id: EffortTier; label: string; modelLabel: string; cost: string; hint: string }[] = [
  { id: "lite", label: "Lite", modelLabel: "VIVI Fast", cost: "1 cr", hint: "Fastest — captions, quick cuts & simple edits" },
  { id: "medium", label: "Medium", modelLabel: "VIVI Balanced", cost: "1 cr", hint: "Balanced — standard motion graphics & retention edits" },
  { id: "high", label: "High", modelLabel: "VIVI Pro", cost: "1.5 cr", hint: "VIVI Pro — complex multi-scene direction & heavy motion" },
] as const;

export type PromptAssetsBarProps = {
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
  compact = false,
}: PromptAssetsBarProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const extraVideoInputRef = useRef<HTMLInputElement>(null);
  const refVideoInputRef = useRef<HTMLInputElement>(null);
  const sfxInputRef = useRef<HTMLInputElement>(null);
  const [analyzingRef, setAnalyzingRef] = useState(false);
  const [sfxMenuOpen, setSfxMenuOpen] = useState(false);
  const [aiImageOpen, setAiImageOpen] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState("");
  const [generatingAiImage, setGeneratingAiImage] = useState(false);
  const [voiceoverOpen, setVoiceoverOpen] = useState(false);
  const [voiceoverText, setVoiceoverText] = useState("");
  const [voiceoverPersona, setVoiceoverPersona] = useState("adam");
  const [generatingVoiceover, setGeneratingVoiceover] = useState(false);
  const [shortFilmOpen, setShortFilmOpen] = useState(false);
  const [shortFilmPrompt, setShortFilmPrompt] = useState("");
  const [shortFilmGenre, setShortFilmGenre] = useState<"sci-fi" | "cyberpunk" | "noir" | "fantasy" | "documentary" | "drama" | "action">("sci-fi");
  const [shortFilmAspect, setShortFilmAspect] = useState<"16:9" | "9:16">("16:9");
  const [shortFilmVoice, setShortFilmVoice] = useState("marcus");
  const [generatingShortFilm, setGeneratingShortFilm] = useState(false);
  const [generatedVoiceover, setGeneratedVoiceover] = useState<{
    audioUrl: string;
    voiceLabel: string;
    duration: number;
    text: string;
  } | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);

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
      if (next.length >= 6) break;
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
            setSfxMenuOpen(false);
          }
          e.target.value = "";
        }}
      />

      {/* Row 1: Lite / Medium / High (Opus) Selector + Quick Attachment Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Lite / Medium / High (Opus) Tier Selector */}
        <div
          className={cn(
            "inline-flex items-center gap-0.5 rounded-full border p-0.5",
            dark ? "border-white/15 bg-white/[0.04]" : "border-[var(--border)] bg-[var(--bg)]",
          )}
          role="group"
          aria-label="AI Effort Tier"
        >
          {EFFORT_OPTIONS.map((tier) => {
            const active = effort === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onEffortChange(tier.id)}
                title={`${tier.label} (${tier.modelLabel}) — ${tier.hint}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                  active
                    ? tier.id === "high"
                      ? "bg-[#ff5a1f] text-white shadow-sm"
                      : dark
                        ? "bg-white text-[#111113]"
                        : "bg-[var(--fg)] text-[var(--bg)]"
                    : dark
                      ? "text-white/70 hover:text-white"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]",
                )}
              >
                {tier.id === "high" && <Sparkles className="size-3" />}
                <span>{tier.label}</span>
                {!compact && (
                  <span className={cn("font-mono text-[10px]", active ? "opacity-90" : "opacity-60")}>
                    {tier.id === "high" ? "Opus · 1.5cr" : tier.cost}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Prompt Attachment Slots: Photos, Extra Footage, Reference Video, SFX Slot */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              dark
                ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
            title="Add specific photos in the prompt (to insert in the video or use as visual reference)"
          >
            <ImagePlus className="size-3.5 text-[#ff5a1f]" />
            <span>+ Photo</span>
          </button>

          <button
            type="button"
            onClick={() => setShortFilmOpen((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
              shortFilmOpen
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-300"
                : dark
                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-400 hover:border-cyan-400"
                  : "border-cyan-500/50 bg-cyan-50 text-cyan-600 hover:bg-cyan-100",
            )}
            title="Generate a Photorealistic 4-Shot Cinematic Short Film Arc via Gemini/Veo-grade Engine ($0)"
          >
            <Film className="size-3.5 text-cyan-400" />
            <span>+ Cinematic Short Film ($0)</span>
          </button>

          <button
            type="button"
            onClick={() => setAiImageOpen((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              aiImageOpen
                ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]"
                : dark
                  ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
            title="Generate a 100% Free AI Image via VIVI Autonomous Engine ($0)"
          >
            <Sparkles className="size-3.5 text-[#ff5a1f]" />
            <span>+ Free AI Image</span>
          </button>

          <button
            type="button"
            onClick={() => setVoiceoverOpen((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              voiceoverOpen || generatedVoiceover
                ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]"
                : dark
                  ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
            title="Synthesize 100% Free Studio Neural Voiceover ($0) with automatic word-level caption sync"
          >
            <Volume2 className="size-3.5 text-[#ff5a1f]" />
            <span>{generatedVoiceover ? "Voiceover Ready" : "+ Free Voiceover"}</span>
          </button>

          <button
            type="button"
            onClick={() => extraVideoInputRef.current?.click()}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              dark
                ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
            title="Add additional B-roll or secondary footage clips to use in the edit"
          >
            <Film className="size-3.5 text-[#ff5a1f]" />
            <span>+ Extra Footage</span>
          </button>

          <button
            type="button"
            onClick={() => refVideoInputRef.current?.click()}
            disabled={analyzingRef}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              referenceAnalysis
                ? "border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]"
                : dark
                  ? "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
            title="Drop a reference video so Era AI copies its cut pacing and edit style"
          >
            {analyzingRef ? <Loader2 className="size-3.5 animate-spin text-[#ff5a1f]" /> : <Wand2 className="size-3.5 text-[#ff5a1f]" />}
            <span>{analyzingRef ? "Analyzing Cuts…" : referenceAnalysis ? "Ref Video Ready" : "+ Reference Video"}</span>
          </button>

          {/* Dedicated SFX Slot Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSfxMenuOpen((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                sfxPack !== "none"
                  ? "border-[#ff5a1f]/50 bg-[#ff5a1f]/10 text-current"
                  : dark
                    ? "border-white/15 bg-white/[0.04] text-white/75"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]",
              )}
              title="Select Sound Effects (SFX) pack or upload custom SFX audio"
            >
              <Volume2 className="size-3.5 text-[#ff5a1f]" />
              <span className="max-w-[140px] truncate">{currentSfxLabel}</span>
            </button>

            {sfxMenuOpen && (
              <div
                className={cn(
                  "absolute bottom-full right-0 z-50 mb-2 w-60 rounded-xl border p-2 shadow-xl",
                  dark ? "border-white/15 bg-[#16161a] text-white" : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]",
                )}
              >
                <p className="px-2 py-1 font-mono text-[10px] uppercase opacity-60">SFX Slot</p>
                {SFX_PACK_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSfxPackChange(opt.id);
                      setSfxMenuOpen(false);
                    }}
                    className={cn(
                      "flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                      sfxPack === opt.id ? "bg-[#ff5a1f] text-white" : "hover:bg-white/10",
                    )}
                  >
                    <span className="font-medium">{opt.label}</span>
                    <span className="text-[10px] opacity-75">{opt.hint}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-current/10" />
                <button
                  type="button"
                  onClick={() => sfxInputRef.current?.click()}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#ff5a1f] hover:bg-[#ff5a1f]/10"
                >
                  <span>+ Upload custom SFX (.mp3/.wav)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Zero-Cost Photorealistic Cinematic Short Film Generator Panel */}
      {shortFilmOpen && (
        <div
          className={cn(
            "flex flex-col gap-2 rounded-xl border p-3 text-xs shadow-md",
            dark ? "border-cyan-500/30 bg-[#0B0F19] text-white" : "border-cyan-500/30 bg-cyan-50/50 text-[var(--fg)]",
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-400">
              <Film className="size-4" />
              <span>Cinematic AI Short Film Engine (Gemini / Veo-grade)</span>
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
              <option value="marcus">Marcus (Deep Cinema)</option>
              <option value="adam">Adam (Narrative)</option>
              <option value="rachel">Rachel (Studio)</option>
              <option value="bella">Bella (Warm)</option>
              <option value="tariq">Tariq (Arabic)</option>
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
            dark ? "border-white/15 bg-white/[0.04] text-white" : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]",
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
            dark ? "border-white/15 bg-white/[0.04] text-white" : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]",
          )}
        >
          <Volume2 className="size-3.5 shrink-0 text-[#ff5a1f]" />
          <select
            value={voiceoverPersona}
            onChange={(e) => setVoiceoverPersona(e.target.value)}
            className={cn(
              "rounded-lg border px-2 py-1 text-xs font-medium focus:outline-none",
              dark ? "border-white/15 bg-[#16161a] text-white" : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]",
            )}
          >
            <option value="adam">Adam · Deep Narrative</option>
            <option value="rachel">Rachel · Crisp Studio</option>
            <option value="antoni">Antoni · Dynamic Creator</option>
            <option value="bella">Bella · Warm Editorial</option>
          </select>
          <input
            type="text"
            value={voiceoverText}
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
                dark ? "border-white/15 bg-white/[0.05]" : "border-[var(--border)] bg-[var(--bg)]",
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
                dark ? "border-white/15 bg-white/[0.05]" : "border-[var(--border)] bg-[var(--bg)]",
              )}
            >
              <Film className="size-3.5 text-[#ff5a1f]" />
              <span className="max-w-[130px] truncate font-medium">{f.name}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] opacity-75">Extra Clip</span>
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
              <span className="font-medium">Ref: {referenceAnalysis.fileName}</span>
              <span className="font-mono text-[10px] text-[#ff5a1f]">
                {referenceAnalysis.cuts.length} cuts · {referenceAnalysis.avgShotSec}s avg ({referenceAnalysis.pace})
              </span>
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
