"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Dna as DnaIcon,
  Film,
  Flame,
  Loader2,
  Scissors,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { PromptAssetsBar } from "@/components/create/PromptAssetsBar";
import { CREDIT_TENTHS, displayCredits } from "@/lib/claude/credits";
import { samples } from "@/content/samples";
import { savePendingChat } from "@/lib/chat-handoff";
import type { EffortTier } from "@/lib/claude/models";
import { cn } from "@/lib/cn";
import { blankDna, dnaBrief, type Dna } from "@/lib/dna";
import { ACCEPT_ATTRIBUTE, MAX_UPLOAD_BYTES, resolveVideoType } from "@/lib/storage/config";
import {
  analyzeReferenceVideo,
  type ExtraFootageItem,
  type PhotoItem,
  type ReferenceVideoAnalysis,
} from "@/lib/video-analysis";

type WorkspaceTab = "prompt" | "clipping" | "reference";

const TRANSITION_OPTIONS = [
  { id: "film_burn", label: "Film Burn" },
  { id: "glitch", label: "Glitch" },
  { id: "whip_pan", label: "Whip Pan" },
  { id: "flash", label: "Flash Leak" },
  { id: "zoom_punch", label: "Zoom Punch" },
  { id: "dissolve", label: "Dissolve" },
] as const;

export function CreatorsWorkspace({
  activeDna,
  allDnas,
  onSelectDna,
}: {
  activeDna: Dna | null;
  allDnas: Dna[];
  onSelectDna?: (id: string) => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<WorkspaceTab>("prompt");

  // Shared Creator DNA & settings
  const effectiveDna = activeDna ?? blankDna("Creator Studio DNA");
  const [useDna, setUseDna] = useState(true);
  const [effort, setEffort] = useState<EffortTier>("medium");
  const [sampleId, setSampleId] = useState<string>("");
  const [transitions, setTransitions] = useState<string[]>(["zoom_punch", "film_burn"]);
  const [sfxPack, setSfxPack] = useState<string>("whoosh_punch");
  const [customSfxFile, setCustomSfxFile] = useState<File | null>(null);
  const [brollAllowed, setBrollAllowed] = useState<boolean>(false);

  // Main footage upload
  const [mainVideo, setMainVideo] = useState<File | null>(null);
  const [mainDragging, setMainDragging] = useState(false);
  const mainInputRef = useRef<HTMLInputElement>(null);

  // Additional assets in prompt
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [extraFootage, setExtraFootage] = useState<ExtraFootageItem[]>([]);
  const [referenceAnalysis, setReferenceAnalysis] = useState<ReferenceVideoAnalysis | null>(null);
  const [analyzingRef, setAnalyzingRef] = useState(false);
  const [refDragging, setRefDragging] = useState(false);
  const refInputRef = useRef<HTMLInputElement>(null);

  // Tab 1: Prompt mode
  const [promptText, setPromptText] = useState("");

  // Tab 2: AI Clipping mode
  const [clipCount, setClipCount] = useState<3 | 5 | 8>(5);
  const [clipDuration, setClipDuration] = useState<"15-30s" | "30-45s" | "45-60s">("30-45s");
  const [clipFocus, setClipFocus] = useState<"hooks" | "controversial" | "insights" | "story">("hooks");
  const [clipNotes, setClipNotes] = useState("");

  // Tab 3: Reference Video mode
  const [refMode, setRefMode] = useState<"exact" | "style" | "blend_dna">("blend_dna");
  const [refNotes, setRefNotes] = useState("");

  const [error, setError] = useState<string | null>(null);

  function pickMainVideo(file: File | null | undefined) {
    setError(null);
    if (!file) return;
    if (!resolveVideoType(file.name, file.type)) {
      setError("Please drop an MP4, MOV, WebM, or M4V video file.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Video exceeds the maximum upload size.");
      return;
    }
    setMainVideo(file);
  }

  async function handleReferenceUpload(file: File) {
    setError(null);
    setAnalyzingRef(true);
    try {
      const result = await analyzeReferenceVideo(file);
      setReferenceAnalysis(result);
    } catch {
      setError("Could not analyze reference video.");
    } finally {
      setAnalyzingRef(false);
    }
  }

  function toggleTransition(id: string) {
    setTransitions((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function launchToStudio() {
    setError(null);
    const dnaSection = useDna ? `\n\n--- CREATOR ERA DNA PROFILE ---\n${dnaBrief(effectiveDna)}` : "";
    let finalPrompt = "";

    if (tab === "prompt") {
      if (!promptText.trim() && !mainVideo) {
        setError("Write a prompt or drop your footage to start editing.");
        return;
      }
      finalPrompt = `${promptText.trim() || `Edit ${mainVideo?.name ?? "this video"} using my Era DNA profile.`}${dnaSection}`;
    } else if (tab === "clipping") {
      if (!mainVideo && !promptText.trim()) {
        setError("Drop your long-form video above so Era can extract the most interesting viral clips.");
        return;
      }
      const focusLabels = {
        hooks: "highest-retention hooks, emotional peaks, and viral moments",
        controversial: "bold takes, high-tension statements, and debate-sparking moments",
        insights: "actionable frameworks, clearest takeaways, and value-packed explanations",
        story: "best storytelling arcs, setups, and punchlines",
      };
      finalPrompt = [
        `CREATOR AI CLIPPING MODE: Analyze my uploaded long-form video${mainVideo ? ` ("${mainVideo.name}")` : ""} using scene detection & transcript timestamps.`,
        `Extract the ${clipCount} most interesting viral segments (target length ${clipDuration} each) focusing on ${focusLabels[clipFocus]}.`,
        `Deliver a complete, fully edited multi-clip sequence where every clip has a strong opening hook, tight jump-cuts, dynamic motion graphics, transitions (${transitions.join(", ") || "cuts"}), and SFX (${sfxPack}) styled with my Era DNA.`,
        clipNotes.trim() ? `Additional creator clipping notes: ${clipNotes.trim()}` : "",
        dnaSection,
      ]
        .filter(Boolean)
        .join("\n\n");
    } else if (tab === "reference") {
      if (!referenceAnalysis && !refNotes.trim()) {
        setError("Drop a reference video first so Era can extract its cuts, pacing, and visual style.");
        return;
      }
      const modeInstructions = {
        exact: "Clone the reference video's exact cut rhythm, scene durations, transition cadence, and typography timing.",
        style: "Take the reference video's motion graphics style, layout structure, and visual energy as inspiration.",
        blend_dna: "Match the reference video's cut pacing and scene structure while applying my Era DNA colors, fonts, and caption rules.",
      };
      finalPrompt = [
        `CREATOR REFERENCE EDIT MODE: ${modeInstructions[refMode]}`,
        referenceAnalysis ? referenceAnalysis.summary : "",
        refNotes.trim() ? `Creator direction: ${refNotes.trim()}` : "Apply this reference edit structure to my project.",
        dnaSection,
      ]
        .filter(Boolean)
        .join("\n\n");
    }

    const usesType2 = effectiveDna.graphics.types.includes("type2");
    savePendingChat({
      prompt: finalPrompt,
      kind: usesType2 && !mainVideo ? "full_motion" : "hybrid",
      aspect: "9:16",
      effort,
      brollAllowed,
      sampleId: sampleId || null,
      transitions,
      sfxPack,
      customSfxName: customSfxFile?.name ?? null,
      photos,
      extraFootage,
      referenceAnalysis,
      mainVideoFile: mainVideo,
    });

    router.push("/chat");
  }

  return (
    <div id="creator-workspace" className="relative overflow-hidden rounded-[28px] border border-white/15 bg-[#090B10] p-6 shadow-[0_40px_120px_-40px_rgba(255,90,31,0.45)] md:p-8">
      {/* Header + Active DNA Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF8A5C]">
            <Sparkles className="size-3.5 text-[#FF5A1F]" /> 04 · CREATOR WORKSPACE
          </p>
          <h2 id="next-title" className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.02em] text-white md:text-3xl">
            Prompt, Clip Long Videos, or Clone Reference Edits
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Powered directly by your Era DNA — no repetitive setup questions needed.
          </p>
        </div>

        {/* Active DNA Pill */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#FF5A1F]/35 bg-[#FF5A1F]/10 px-3.5 py-2">
          <DnaIcon className="size-4 text-[#FF8A5C]" />
          <div className="text-left">
            <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#FF8A5C]">
              {activeDna ? "Active Era DNA" : "Default Era DNA"}
            </span>
            {allDnas.length > 1 && onSelectDna ? (
              <select
                value={activeDna?.id ?? ""}
                onChange={(e) => onSelectDna(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none"
              >
                {allDnas.map((d) => (
                  <option key={d.id} value={d.id} className="bg-[#0B0C10] text-white">
                    {d.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="block text-xs font-semibold text-white">{effectiveDna.name}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setUseDna((v) => !v)}
            className={cn(
              "ml-2 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium transition-colors",
              useDna ? "bg-[#FF5A1F] text-[#12110F]" : "bg-white/10 text-white/55",
            )}
          >
            {useDna ? "DNA ON" : "DNA OFF"}
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="mt-6 grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Creator workspace modes">
        {[
          {
            id: "prompt" as const,
            icon: Wand2,
            title: "Prompt & Edit with DNA",
            sub: "Write a prompt + attach footage, photos & SFX",
          },
          {
            id: "clipping" as const,
            icon: Scissors,
            title: "AI Clipping (Long → Shorts)",
            sub: "Upload a long video & get viral edited clips back",
          },
          {
            id: "reference" as const,
            icon: Copy,
            title: "Reference Video Cloner",
            sub: "Drop a reference edit & Era matches its cuts/style",
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setError(null);
              }}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition-all",
                active
                  ? "border-[#FF5A1F] bg-[#FF5A1F]/15 text-[#12110F] shadow-[0_12px_36px_-16px_rgba(255,90,31,0.6)]"
                  : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/25 hover:text-white",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl",
                  active ? "bg-[#FF5A1F] text-[#12110F]" : "bg-white/[0.06] text-[#FF8A5C]",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{item.title}</span>
                <span className="mt-0.5 block text-xs text-white/55">{item.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Footage Dropzone (shared across all 3 modes) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8A5C]">
            {tab === "clipping" ? "1. Upload Long-Form Source Video" : "1. Main Raw Footage (Optional for pure motion)"}
          </p>
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMainDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "copy";
              if (!mainDragging) setMainDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (e.currentTarget === e.target) setMainDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMainDragging(false);
              pickMainVideo(e.dataTransfer.files?.[0]);
            }}
            onClick={() => mainInputRef.current?.click()}
            className={cn(
              "group flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center transition-colors",
              mainDragging
                ? "border-[#FF5A1F] bg-[#FF5A1F]/15"
                : mainVideo
                  ? "border-emerald-400/40 bg-emerald-500/[0.07]"
                  : "border-white/15 bg-white/[0.02] hover:border-[#FF5A1F]/60 hover:bg-white/[0.04]",
            )}
          >
            <input
              ref={mainInputRef}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              className="hidden"
              onChange={(e) => {
                pickMainVideo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {mainVideo ? (
              <div className="space-y-2">
                <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                  <Film className="size-5" />
                </span>
                <p className="max-w-[240px] truncate text-sm font-medium text-white">{mainVideo.name}</p>
                <p className="font-mono text-[11px] text-white/55">
                  {(mainVideo.size / (1024 * 1024)).toFixed(1)} MB · Ready for scene detection + DNA
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMainVideo(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 hover:bg-white/20"
                >
                  <X className="size-3" /> Remove
                </button>
              </div>
            ) : (
              <>
                <span className="flex size-10 items-center justify-center rounded-full bg-[#FF5A1F]/15 text-[#FF8A5C] transition-transform group-hover:scale-105">
                  <Upload className="size-5" />
                </span>
                <p className="mt-3 text-sm font-medium text-white">
                  {tab === "clipping" ? "Drop your long video here (podcast, vlog, stream)" : "Drop main footage here or click to browse"}
                </p>
                <p className="mt-1 text-xs text-white/50">MP4, MOV, WebM · Drag & drop supported</p>
              </>
            )}
          </div>

          {/* Website Sample Style Selector + B-Roll Toggle */}
          <div className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/60">Website Sample Reference</span>
              <select
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                className="max-w-[200px] rounded-lg border border-white/15 bg-[#0B0C10] px-2.5 py-1 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
              >
                <option value="">Use my Era DNA only</option>
                {samples.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.type.toUpperCase()} · {s.use})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/60">Visual Mode</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setBrollAllowed(false)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
                    !brollAllowed ? "bg-[#FF5A1F] text-[#12110F]" : "bg-white/[0.06] text-white/60 hover:text-white",
                  )}
                >
                  Pure Motion Graphics
                </button>
                <button
                  type="button"
                  onClick={() => setBrollAllowed(true)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
                    brollAllowed ? "bg-[#FF5A1F] text-[#12110F]" : "bg-white/[0.06] text-white/60 hover:text-white",
                  )}
                >
                  Include B-Roll
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mode-Specific Right Column */}
        <div className="lg:col-span-7">
          {tab === "prompt" && (
            <div className="space-y-4">
              <div>
                <label htmlFor="creator-prompt-input" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8A5C]">
                  2. Creator Prompt (Your Era DNA is applied automatically)
                </label>
                <textarea
                  id="creator-prompt-input"
                  rows={4}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Describe the edit you want — e.g. 'Tighten the hook, add a kinetic KPI card at 0:08, punch in on key lines, and use film burn transitions between chapters...'"
                  className="w-full rounded-2xl border border-white/15 bg-white/[0.03] p-4 text-sm text-white placeholder:text-white/35 focus:border-[#FF5A1F] focus:outline-none"
                />
              </div>

              {/* Transitions */}
              <div>
                <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-white/55">
                  Style Transitions
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TRANSITION_OPTIONS.map((t) => {
                    const active = transitions.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTransition(t.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-[#12110F]"
                            : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white",
                        )}
                      >
                        <Flame className="size-3 text-[#FF8A5C]" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === "clipping" && (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8A5C]">
                  2. AI Viral Clipping Settings (With Your Era DNA)
                </span>
                <span className="rounded-full bg-[#FF5A1F]/20 px-2.5 py-0.5 font-mono text-[10px] text-[#FF8A5C]">
                  Scene detection + Hook Ranker
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-white/75">Number of Edited Clips</label>
                  <div className="grid grid-cols-3 gap-2">
                    {([3, 5, 8] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setClipCount(n)}
                        className={cn(
                          "rounded-xl border py-2 text-xs font-semibold transition-colors",
                          clipCount === n
                            ? "border-[#FF5A1F] bg-[#FF5A1F] text-[#12110F]"
                            : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25",
                        )}
                      >
                        {n} Clips
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-white/75">Target Clip Duration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["15-30s", "30-45s", "45-60s"] as const).map((dur) => (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setClipDuration(dur)}
                        className={cn(
                          "rounded-xl border py-2 text-xs font-semibold transition-colors",
                          clipDuration === dur
                            ? "border-[#FF5A1F] bg-[#FF5A1F] text-[#12110F]"
                            : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25",
                        )}
                      >
                        {dur}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-white/75">What makes a clip interesting for your channel?</label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { id: "hooks" as const, label: "Highest Retention & Viral Hooks" },
                    { id: "controversial" as const, label: "Bold Takes & High-Tension Moments" },
                    { id: "insights" as const, label: "Actionable Frameworks & Value" },
                    { id: "story" as const, label: "Best Storytelling & Punchlines" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setClipFocus(f.id)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                        clipFocus === f.id
                          ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-[#12110F]"
                          : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25",
                      )}
                    >
                      <span>{f.label}</span>
                      {clipFocus === f.id && <Check className="size-3.5 text-[#FF8A5C]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-white/75">Specific topics or timestamps to prioritize (optional)</label>
                <input
                  type="text"
                  value={clipNotes}
                  onChange={(e) => setClipNotes(e.target.value)}
                  placeholder="e.g. Focus on the pricing breakdown around minute 12 and the founder story..."
                  className="w-full rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-[#FF5A1F] focus:outline-none"
                />
              </div>
            </div>
          )}

          {tab === "reference" && (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8A5C]">
                  2. Drop Reference Video to Clone its Edits
                </span>
                <span className="rounded-full bg-[#FF5A1F]/20 px-2.5 py-0.5 font-mono text-[10px] text-[#FF8A5C]">
                  Cut Rhythm + Keyframe Vision
                </span>
              </div>

              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setRefDragging(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "copy";
                  if (!refDragging) setRefDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.currentTarget === e.target) setRefDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setRefDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleReferenceUpload(f);
                }}
                onClick={() => refInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center transition-colors",
                  refDragging
                    ? "border-[#FF5A1F] bg-[#FF5A1F]/15"
                    : referenceAnalysis
                      ? "border-[#FF5A1F]/50 bg-[#FF5A1F]/10"
                      : "border-white/15 bg-white/[0.02] hover:border-[#FF5A1F]/50",
                )}
              >
                <input
                  ref={refInputRef}
                  type="file"
                  accept={ACCEPT_ATTRIBUTE}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleReferenceUpload(f);
                    e.target.value = "";
                  }}
                />
                {analyzingRef ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-[#FF8A5C]">
                    <Loader2 className="size-4 animate-spin" /> Detecting scene cuts, pacing & extracting reference frames...
                  </div>
                ) : referenceAnalysis ? (
                  <div className="w-full text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        Reference Locked: {referenceAnalysis.fileName}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReferenceAnalysis(null);
                        }}
                        className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/70 hover:bg-white/20"
                      >
                        Replace
                      </button>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#FF8A5C]">
                      {referenceAnalysis.cuts.length} scene cuts · {referenceAnalysis.avgShotSec}s avg shot · {referenceAnalysis.pace.toUpperCase()} pace
                    </p>
                    {referenceAnalysis.frames.length > 0 && (
                      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                        {referenceAnalysis.frames.slice(0, 6).map((frame: string, idx: number) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={idx}
                            src={frame}
                            alt={`Reference keyframe ${idx + 1}`}
                            className="h-12 w-20 shrink-0 rounded-lg border border-white/15 object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-2">
                    <p className="text-xs font-semibold text-white">
                      Drop any Reference Edit Video here (TikTok, Reel, Short, or Timeline Export)
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/50">
                      Era extracts every cut timestamp, pacing rhythm & visual layout to replicate on your video
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "blend_dna" as const, label: "Reference Cuts + My DNA" },
                  { id: "exact" as const, label: "Clone Exact Edit Rhythm" },
                  { id: "style" as const, label: "Take Graphics as Reference" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRefMode(m.id)}
                    className={cn(
                      "rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-colors",
                      refMode === m.id
                        ? "border-[#FF5A1F] bg-[#FF5A1F] text-[#12110F]"
                        : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={refNotes}
                onChange={(e) => setRefNotes(e.target.value)}
                placeholder="What do you love most about this reference video? (e.g. 'Copy the fast intro hook and split-screen comparisons')"
                className="w-full rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>
          )}

          {/* PromptAssetsBar: Effort Tier (Lite/Medium/High Opus), Photos, Extra Footage, Reference Video, SFX Slot */}
          <div className="mt-4">
            <PromptAssetsBar
              dark
              effort={effort}
              onEffortChange={setEffort}
              sfxPack={sfxPack}
              onSfxPackChange={setSfxPack}
              customSfxName={customSfxFile?.name ?? null}
              onCustomSfxChange={setCustomSfxFile}
              photos={photos}
              onPhotosChange={setPhotos}
              extraFootage={extraFootage}
              onExtraFootageChange={setExtraFootage}
              referenceAnalysis={referenceAnalysis}
              onReferenceAnalysisChange={setReferenceAnalysis}
            />
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-medium text-rose-400">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-white/50">
              Model tier: <strong className="uppercase text-white">{effort}</strong>{" "}
              {effort === "high" ? `(VIVI Pro · ${displayCredits(CREDIT_TENTHS.opusExport)} credits)` : `(${displayCredits(CREDIT_TENTHS.export)} credits)`}
            </p>
            <button
              type="button"
              onClick={launchToStudio}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#FF5A1F] px-7 text-sm font-semibold text-[#12110F] shadow-[0_12px_40px_-12px_#FF5A1F] transition-transform hover:-translate-y-0.5"
            >
              {tab === "clipping"
                ? `Extract & Edit ${clipCount} Clips with DNA`
                : tab === "reference"
                  ? "Match Reference & Edit in Studio"
                  : "Generate Edit with Era DNA"}
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
