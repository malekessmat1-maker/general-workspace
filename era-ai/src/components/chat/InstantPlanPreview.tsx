"use client";

import { useEffect, useRef, useState } from "react";
import { Code2, Eye, Loader2, Pause, Play, RotateCcw, Sparkles, Terminal, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/cn";

export type PreviewOverlay = {
  start: number;
  end: number;
  type?: string;
  detail?: string;
  transition?: string;
  primitive?: string;
  cameraMove?: string;
  vfx?: string;
  sfx?: string;
  media?: { kind: string; query: string };
};

export type PreviewCaption = {
  start: number;
  end: number;
  text: string;
  template?: string;
};

export type PreviewPlan = {
  title?: string;
  duration?: number;
  clips?: { in: number; out: number }[];
  captions?: PreviewCaption[];
  overlays?: PreviewOverlay[];
  music?: string;
  voiceover?: { text: string; voice?: string; url?: string };
  notes?: string;
};

function extractQuoted(detail: string): string[] {
  const out: string[] = [];
  const re = /['‘"“]([^'’"”\n]{1,50})['’"”]/g;
  for (const m of detail.matchAll(re)) {
    const t = m[1].trim();
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 3) break;
  }
  if (!out.length) {
    const clean = detail.replace(/\[(?:transition|primitive|camera|vfx):\w+\]/gi, "").trim();
    if (clean) out.push(clean.slice(0, 36));
  }
  return out;
}

function detectPrimitive(o: PreviewOverlay): string {
  if (o.primitive) return o.primitive;
  const d = (o.detail ?? "").toLowerCase();
  if (/\[primitive:chart\]|chart|graph|roi|revenue|kpi|stat|counter|%/.test(d)) return "chart";
  if (/\[primitive:timeline\]|timeline|roadmap|step 1|step 2|workflow/.test(d)) return "timeline";
  if (/\[primitive:terminal\]|terminal|cli|claude code|command/.test(d)) return "terminal";
  if (/\[primitive:ui_card\]|ui_card|3d card|dashboard|saas|glass card/.test(d)) return "ui_card";
  if (/\[primitive:kinetic_slam\]|kinetic|slam/.test(d)) return "kinetic_slam";
  return "standard";
}

function detectCamera(o: PreviewOverlay): string {
  if (o.cameraMove) return o.cameraMove;
  const d = (o.detail ?? "").toLowerCase();
  const m = /\[camera:(\w+)\]/.exec(d);
  if (m) return m[1];
  if (/crash[ _-]?zoom/.test(d)) return "crash_zoom";
  if (/parallax/.test(d)) return "parallax_3d";
  if (/handheld/.test(d)) return "handheld";
  if (/dutch/.test(d)) return "dutch_tilt";
  return "dolly_in";
}

function detectVfx(o: PreviewOverlay): string | null {
  if (o.vfx) return o.vfx;
  const d = (o.detail ?? "").toLowerCase();
  const m = /\[vfx:(\w+)\]/.exec(d);
  if (m) return m[1];
  if (/halation/.test(d)) return "halation";
  if (/anamorphic/.test(d)) return "anamorphic";
  if (/chromatic|glitch/.test(d)) return "chromatic";
  if (/crt|vhs/.test(d)) return "crt_vhs";
  return null;
}

export function InstantPlanPreview({ plan }: { plan: PreviewPlan }) {
  const duration = Math.max(2, plan.duration ?? 8);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [tab, setTab] = useState<"stage" | "agent">("stage");
  const [voiceUrl, setVoiceUrl] = useState<string | null>(plan.voiceover?.url ?? null);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTickRef.current = null;
      return;
    }
    const step = (now: number) => {
      if (lastTickRef.current === null) lastTickRef.current = now;
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      setTime((prev) => {
        const next = prev + dt;
        if (next >= duration) {
          setPlaying(false);
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, duration]);

  const handleSynthesizeAndPlayVoiceover = async () => {
    if (voiceUrl) {
      setPlaying(true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => undefined);
      }
      return;
    }
    const script =
      plan.voiceover?.text ||
      (plan.captions ?? []).map((c) => c.text).join(". ").trim() ||
      plan.title ||
      "Welcome to Era AI Studio.";
    setLoadingVoice(true);
    try {
      const res = await fetch("/api/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, voice: plan.voiceover?.voice ?? "adam" }),
      });
      const data = (await res.json()) as { audioUrl?: string };
      if (res.ok && data.audioUrl) {
        setVoiceUrl(data.audioUrl);
        setTime(0);
        setPlaying(true);
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            void audioRef.current.play().catch(() => undefined);
          }
        }, 80);
      }
    } finally {
      setLoadingVoice(false);
    }
  };

  const togglePlay = () => {
    const next = !playing;
    setPlaying(next);
    if (audioRef.current) {
      if (next) {
        audioRef.current.currentTime = time;
        void audioRef.current.play().catch(() => undefined);
      } else {
        audioRef.current.pause();
      }
    }
  };

  const overlays = plan.overlays ?? [];
  const captions = plan.captions ?? [];
  const activeOverlay =
    overlays.find((o) => time >= o.start && time <= o.end) ??
    overlays[Math.min(overlays.length - 1, Math.floor((time / duration) * Math.max(1, overlays.length)))];
  const activeCaption = captions.find((c) => time >= c.start && time <= c.end) ?? null;

  const primitive = activeOverlay ? detectPrimitive(activeOverlay) : "standard";
  const cameraMove = activeOverlay ? detectCamera(activeOverlay) : "dolly_in";
  const vfxLook = activeOverlay ? detectVfx(activeOverlay) : null;
  const keywords = activeOverlay ? extractQuoted(activeOverlay.detail ?? "") : [plan.title ?? "ERA STUDIO"];
  const localProgress = activeOverlay
    ? Math.max(0, Math.min(1, (time - activeOverlay.start) / Math.max(0.4, activeOverlay.end - activeOverlay.start)))
    : (time % 2.5) / 2.5;

  // Camera transform simulation
  const camStyle = (() => {
    if (cameraMove === "crash_zoom") {
      const s = 1.35 - Math.min(1, localProgress * 3.5) * 0.32;
      return `scale(${s.toFixed(3)})`;
    }
    if (cameraMove === "parallax_3d") {
      const ry = -7 + localProgress * 14;
      return `perspective(800px) rotateY(${ry.toFixed(1)}deg) rotateX(4deg) scale(1.04)`;
    }
    if (cameraMove === "dutch_tilt") {
      return `rotate(-3.5deg) scale(1.05)`;
    }
    if (cameraMove === "handheld") {
      const dx = Math.sin(time * 9) * 3;
      const dy = Math.cos(time * 7) * 3;
      return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(1.03)`;
    }
    return `scale(${(1 + localProgress * 0.12).toFixed(3)})`;
  })();

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-[#0B0C10] text-white shadow-lg">
      {voiceUrl && <audio ref={audioRef} src={voiceUrl} muted={muted} preload="auto" className="hidden" />}

      {/* Top Claude Code / MotionVid / Higgsfield Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12141C] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ff5a1f]/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#ff5a1f]">
            <Sparkles className="size-3" /> INSTANT 60FPS PREVIEW · $0
          </span>
          <span className="font-mono text-[11px] text-white/60">
            MotionVid: <strong className="text-white/90">{primitive.toUpperCase()}</strong> · Higgsfield:{" "}
            <strong className="text-white/90">{cameraMove.toUpperCase()}</strong>
            {vfxLook ? ` + ${vfxLook.toUpperCase()}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("stage")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
              tab === "stage" ? "bg-[#ff5a1f] text-white" : "text-white/70 hover:bg-white/10",
            )}
          >
            <Eye className="size-3" /> Live Stage
          </button>
          <button
            type="button"
            onClick={() => setTab("agent")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
              tab === "agent" ? "bg-[#ff5a1f] text-white" : "text-white/70 hover:bg-white/10",
            )}
          >
            <Terminal className="size-3" /> Claude Code Inspector
          </button>
        </div>
      </div>

      {tab === "stage" ? (
        <div className="p-3">
          {/* Interactive 60fps Viewport */}
          <div className="relative mx-auto flex aspect-[9/16] max-h-[380px] w-full max-w-[230px] flex-col items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#08090F] p-4 shadow-2xl">
            {/* Ambient Stage Glow */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: "radial-gradient(circle at 50% 42%, rgba(91,124,255,0.28) 0%, rgba(255,90,31,0.12) 45%, transparent 75%)",
              }}
            />

            {/* Higgsfield Camera Rig Wrapper */}
            <div
              className="relative z-10 flex w-full flex-col items-center justify-center gap-3 transition-transform duration-75"
              style={{ transform: camStyle }}
            >
              {primitive === "chart" ? (
                <div className="w-full rounded-xl border border-[#5B7CFF]/40 bg-[#101320]/90 p-3 shadow-xl">
                  <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-white/60">
                    <span>{keywords[1] ?? "METRIC GROWTH"}</span>
                    <span className="rounded-full bg-[#ff5a1f]/20 px-1.5 py-0.5 text-[#ff5a1f]">▲ +240%</span>
                  </div>
                  <div className="mt-1 font-display text-lg font-extrabold tracking-tight text-white">
                    {keywords[0] ?? "3.8x VELOCITY"}
                  </div>
                  <div className="mt-2 flex h-20 items-end justify-between gap-1.5 border-b border-white/15 pb-1">
                    {[0.35, 0.52, 0.46, 0.75, 0.98].map((b, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-t transition-all duration-150"
                        style={{
                          height: `${Math.max(12, Math.min(100, b * Math.min(1, localProgress * 2.2) * 100))}%`,
                          background: idx === 4 ? "linear-gradient(180deg, #ff5a1f, #5B7CFF)" : "rgba(255,255,255,0.2)",
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : primitive === "terminal" ? (
                <div className="w-full overflow-hidden rounded-xl border border-emerald-500/40 bg-[#07090E] font-mono text-[10px] shadow-xl">
                  <div className="flex items-center gap-1 border-b border-white/10 bg-[#111520] px-2.5 py-1.5">
                    <span className="size-2 rounded-full bg-red-500" />
                    <span className="size-2 rounded-full bg-amber-400" />
                    <span className="size-2 rounded-full bg-emerald-500" />
                    <span className="ml-1 text-[9px] text-white/50">claude-code · vivi</span>
                  </div>
                  <div className="space-y-1.5 p-2.5">
                    <div className="text-white">$ era --scene &quot;{keywords[0] ?? "LAUNCH"}&quot;</div>
                    <div className="text-emerald-400">✓ MotionVid vector rig ready</div>
                    <div className="text-[#ff5a1f]">✓ Higgsfield {cameraMove} active</div>
                  </div>
                </div>
              ) : primitive === "timeline" ? (
                <div className="w-full space-y-1.5 rounded-xl border border-white/15 bg-[#101320]/90 p-2.5">
                  {(keywords.length >= 2 ? keywords : [keywords[0] ?? "STEP 1", "BUILD", "LAUNCH"]).map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5">
                      <span className="flex size-4 items-center justify-center rounded-full bg-[#ff5a1f] font-mono text-[9px] font-bold">
                        0{idx + 1}
                      </span>
                      <span className="truncate text-[11px] font-bold uppercase">{step}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="w-full rounded-xl border border-white/20 bg-white/[0.06] p-3 text-center backdrop-blur-md">
                  <span className="inline-block rounded-full bg-[#ff5a1f]/25 px-2 py-0.5 font-mono text-[9px] font-bold text-[#ff5a1f]">
                    ● {primitive === "ui_card" ? "3D GLASS CARD" : "KINETIC STAGE"}
                  </span>
                  <div className="mt-1.5 font-display text-xl font-black uppercase leading-tight tracking-tight text-white">
                    {keywords[0] ?? plan.title ?? "ERA AI STUDIO"}
                  </div>
                  {keywords[1] && <div className="mt-1 text-xs font-semibold text-white/75">{keywords[1]}</div>}
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-[#ff5a1f] transition-all duration-75"
                      style={{ width: `${Math.min(100, localProgress * 140)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Higgsfield Optical VFX Overlay */}
            {vfxLook === "halation" && (
              <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_45px_rgba(255,75,25,0.45)]" />
            )}
            {vfxLook === "anamorphic" && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent blur-[1px]" />
            )}

            {/* Live Synced Caption Overlay */}
            {activeCaption && (
              <div className="absolute inset-x-3 bottom-4 z-20 rounded-lg bg-black/75 px-2.5 py-1.5 text-center backdrop-blur-sm">
                <p className="font-sans text-xs font-extrabold uppercase tracking-wide text-white">
                  {activeCaption.text}
                </p>
              </div>
            )}
          </div>

          {/* Transport Scrubber & ElevenLabs-Style Free Neural Voiceover Trigger */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#ff5a1f] px-3.5 text-xs font-semibold text-white"
            >
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              {playing ? "Pause" : "Play 60fps Preview"}
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTime(0);
              }}
              className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 text-white/75 hover:text-white"
              title="Restart preview"
            >
              <RotateCcw className="size-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={time}
              onChange={(e) => {
                setPlaying(false);
                setTime(Number(e.target.value));
              }}
              className="h-1.5 flex-1 cursor-pointer accent-[#ff5a1f]"
            />

            <span className="font-mono text-[11px] text-white/70">
              {time.toFixed(1)}s / {duration.toFixed(1)}s
            </span>

            <button
              type="button"
              disabled={loadingVoice}
              onClick={() => void handleSynthesizeAndPlayVoiceover()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#ff5a1f]/50 bg-[#ff5a1f]/15 px-3 text-xs font-medium text-[#ff5a1f] hover:bg-[#ff5a1f]/25 disabled:opacity-50"
              title="Synthesize and play 100% Free Neural Voiceover ($0) synced to this plan"
            >
              {loadingVoice ? <Loader2 className="size-3.5 animate-spin" /> : <Volume2 className="size-3.5" />}
              <span>{loadingVoice ? "Synthesizing…" : voiceUrl ? "Replay AI Voice ($0)" : "+ AI Voiceover ($0)"}</span>
            </button>

            {voiceUrl && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 text-white/75"
                title={muted ? "Unmute" : "Mute"}
              >
                {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Claude Code Live Scene & Tool Inspector */
        <div className="space-y-2 p-3.5 font-mono text-xs">
          <div className="flex items-center justify-between text-[11px] text-emerald-400">
            <span className="flex items-center gap-1.5">
              <Code2 className="size-3.5" /> claude-code · scene-graph compiled ({overlays.length} vector nodes)
            </span>
            <span className="text-white/50">$0.00 runtime cost</span>
          </div>
          <div className="max-h-56 space-y-1.5 overflow-auto pr-1">
            {overlays.map((o, i) => {
              const prim = detectPrimitive(o);
              const cam = detectCamera(o);
              const vfx = detectVfx(o);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setTime(o.start + 0.05);
                    setTab("stage");
                  }}
                  className="flex w-full flex-col gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-2 text-left hover:border-[#ff5a1f]/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[#ff5a1f]">
                      Scene #{i + 1} [{o.start.toFixed(1)}s–{o.end.toFixed(1)}s]
                    </span>
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-blue-300">primitive:{prim}</span>
                      <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-purple-300">cam:{cam}</span>
                      {vfx && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">vfx:{vfx}</span>}
                    </div>
                  </div>
                  <p className="truncate text-[11px] text-white/80">{o.detail}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
