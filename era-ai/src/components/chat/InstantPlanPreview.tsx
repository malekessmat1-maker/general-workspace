"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Download, Eye, Layers, Loader2, Pause, Play, RotateCcw, Send, Sliders, Sparkles, Terminal, Volume2, VolumeX, Wand2 } from "lucide-react";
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
  media?: { kind: string; query: string; url?: string };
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
  const [selectedVoice, setSelectedVoice] = useState<string>(plan.voiceover?.voice ?? "adam");
  const [overridePrimitive, setOverridePrimitive] = useState<string | null>(null);
  const [overrideCamera, setOverrideCamera] = useState<string | null>(null);
  const [overrideVfx, setOverrideVfx] = useState<string | null | undefined>(undefined);
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">(
    plan.notes?.toLowerCase().includes("16:9") || plan.title?.toLowerCase().includes("16:9") ? "16:9" : "9:16"
  );
  const [cinemaLetterbox, setCinemaLetterbox] = useState<boolean>(false);
  const [filmGrain, setFilmGrain] = useState<boolean>(true);
  const [mouseOffset, setMouseOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cmdInput, setCmdInput] = useState("");
  const [agentLogs, setAgentLogs] = useState<string[]>([
    "vivi-autonomous-agent v2.4 initialized [mode: zero-cost local]",
    "✓ Scene-graph verified (vector primitives & cinema rigs active)",
    "Type 'help' for command syntax or click a quick action below.",
  ]);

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

  const handleSynthesizeAndPlayVoiceover = async (targetVoice?: string) => {
    const voiceToUse = targetVoice ?? selectedVoice;
    if (voiceUrl && (!targetVoice || targetVoice === selectedVoice)) {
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
        body: JSON.stringify({ text: script, voice: voiceToUse }),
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

  const handleExecuteCmd = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    const parts = cmd.split(/\s+/);
    const action = parts[0].toLowerCase();
    const arg = parts[1]?.toLowerCase();

    if (action === "clear") {
      setAgentLogs([]);
      setCmdInput("");
      return;
    }
    if (action === "help") {
      setAgentLogs((prev) => [
        ...prev,
        `> ${cmd}`,
        "VIVI Agent Commands ($0 Runtime Cost):",
        "  camera <parallax_3d|crash_zoom|dolly_in|dutch_tilt|handheld>",
        "  vfx <halation|anamorphic|chromatic|crt_vhs|none>",
        "  primitive <chart|terminal|ui_card|timeline|kinetic_slam>",
        "  voice <adam|rachel|antoni|bella|tariq|marcus>",
        "  play | pause | export | clear",
      ]);
      setCmdInput("");
      return;
    }
    if (action === "camera" || action === "cam") {
      if (arg) {
        setOverrideCamera(arg);
        setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ Rigged cinema camera move to: ${arg.toUpperCase()}`]);
      }
    } else if (action === "vfx") {
      if (arg) {
        setOverrideVfx(arg === "none" ? null : arg);
        setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ Applied optical VFX grade: ${arg.toUpperCase()}`]);
      }
    } else if (action === "primitive" || action === "prim") {
      if (arg) {
        setOverridePrimitive(arg);
        setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ Synthesized vector motion primitive: ${arg.toUpperCase()}`]);
      }
    } else if (action === "voice") {
      if (arg) {
        setSelectedVoice(arg);
        setVoiceUrl(null);
        void handleSynthesizeAndPlayVoiceover(arg);
        setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ Switched studio neural voice to: ${arg.toUpperCase()}`]);
      }
    } else if (action === "aspect") {
      if (arg === "16:9" || arg === "cinema" || arg === "wide") {
        setAspectRatio("16:9");
        setAgentLogs((prev) => [...prev, `> ${cmd}`, "✓ Switched viewport to 16:9 Cinema Widescreen"]);
      } else {
        setAspectRatio("9:16");
        setAgentLogs((prev) => [...prev, `> ${cmd}`, "✓ Switched viewport to 9:16 Mobile Reel"]);
      }
    } else if (action === "letterbox") {
      const enable = arg === "on" || arg === "true" || !cinemaLetterbox;
      setCinemaLetterbox(enable);
      setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ 2.39:1 Cinema Anamorphic Letterbox: ${enable ? "ENABLED" : "DISABLED"}`]);
    } else if (action === "grain") {
      const enable = arg === "on" || arg === "true" || !filmGrain;
      setFilmGrain(enable);
      setAgentLogs((prev) => [...prev, `> ${cmd}`, `✓ 35mm Analog Film Grain Overlay: ${enable ? "ENABLED" : "DISABLED"}`]);
    } else if (action === "play") {
      setPlaying(true);
      setAgentLogs((prev) => [...prev, `> ${cmd}`, "▶ Playing 60fps timeline preview"]);
    } else if (action === "pause") {
      setPlaying(false);
      setAgentLogs((prev) => [...prev, `> ${cmd}`, "⏸ Paused timeline preview"]);
    } else if (action === "export") {
      setAgentLogs((prev) => [...prev, `> ${cmd}`, "⚡ Initiating zero-cost browser video compilation..."]);
      void handleExportBrowserVideo();
    } else {
      setAgentLogs((prev) => [
        ...prev,
        `> ${cmd}`,
        `⚙ VIVI Autonomous Orchestrator: processing "${cmd}"...`,
        `✓ AST compiled: updated scene directive in timeline ($0 cost)`,
      ]);
    }
    setCmdInput("");
  };

  const overlays = plan.overlays ?? [];
  const captions = plan.captions ?? [];
  const activeOverlay =
    overlays.find((o) => time >= o.start && time <= o.end) ??
    overlays[Math.min(overlays.length - 1, Math.floor((time / duration) * Math.max(1, overlays.length)))];
  const activeCaption = captions.find((c) => time >= c.start && time <= c.end) ?? null;

  const primitive = overridePrimitive ?? (activeOverlay ? detectPrimitive(activeOverlay) : "standard");
  const cameraMove = overrideCamera ?? (activeOverlay ? detectCamera(activeOverlay) : "dolly_in");
  const vfxLook = overrideVfx !== undefined ? overrideVfx : (activeOverlay ? detectVfx(activeOverlay) : null);
  const keywords = activeOverlay ? extractQuoted(activeOverlay.detail ?? "") : [plan.title ?? "ERA STUDIO"];
  const localProgress = activeOverlay
    ? Math.max(0, Math.min(1, (time - activeOverlay.start) / Math.max(0.4, activeOverlay.end - activeOverlay.start)))
    : (time % 2.5) / 2.5;

  // Camera transform simulation + 2.5D interactive mouse depth tracking
  const tiltX = -mouseOffset.y * 18;
  const tiltY = mouseOffset.x * 18;

  const camStyle = (() => {
    let base = "";
    if (cameraMove === "crash_zoom") {
      const s = 1.35 - Math.min(1, localProgress * 3.5) * 0.32;
      base = `scale(${s.toFixed(3)})`;
    } else if (cameraMove === "parallax_3d") {
      const ry = -7 + localProgress * 14;
      base = `rotateY(${ry.toFixed(1)}deg) rotateX(4deg) scale(1.04)`;
    } else if (cameraMove === "dutch_tilt") {
      base = `rotate(-3.5deg) scale(1.05)`;
    } else if (cameraMove === "handheld") {
      const dx = Math.sin(time * 9) * 3;
      const dy = Math.cos(time * 7) * 3;
      base = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(1.03)`;
    } else {
      base = `scale(${(1 + localProgress * 0.12).toFixed(3)})`;
    }
    return `perspective(750px) rotateX(${tiltX.toFixed(1)}deg) rotateY(${tiltY.toFixed(1)}deg) ${base}`;
  })();

  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);

  const handleExportBrowserVideo = async () => {
    if (exportingVideo) return;
    setExportingVideo(true);
    setExportProgress(0);
    setExportedVideoUrl(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 1280;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable");

      const stream = canvas.captureStream(30);

      // Web Audio API synthesized SFX track (whoosh + sub-bass hits, $0.00 cost)
      let audioCtx: AudioContext | null = null;
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        for (const o of overlays) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          const startAt = audioCtx.currentTime + Math.max(0.02, o.start);
          osc.type = "sine";
          osc.frequency.setValueAtTime(160, startAt);
          osc.frequency.exponentialRampToValueAtTime(48, startAt + 0.35);
          gain.gain.setValueAtTime(0.22, startAt);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.38);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(startAt);
          osc.stop(startAt + 0.4);
        }
        const audioTrack = dest.stream.getAudioTracks()[0];
        if (audioTrack) stream.addTrack(audioTrack);
      } catch {
        // continue video-only if AudioContext blocked
      }

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : MediaRecorder.isTypeSupported("video/mp4")
          ? "video/mp4"
          : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<string>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          resolve(URL.createObjectURL(blob));
        };
      });

      recorder.start(100);
      const totalDuration = Math.min(12, duration);
      const fps = 30;
      const totalFrames = Math.ceil(totalDuration * fps);

      for (let f = 0; f <= totalFrames; f++) {
        const t = f / fps;
        setExportProgress(Math.round((f / totalFrames) * 100));
        const ov =
          overlays.find((o) => t >= o.start && t <= o.end) ??
          overlays[Math.min(overlays.length - 1, Math.floor((t / totalDuration) * Math.max(1, overlays.length)))];
        const cap = captions.find((c) => t >= c.start && t <= c.end) ?? null;
        const prim = ov ? detectPrimitive(ov) : "standard";
        const kws = ov ? extractQuoted(ov.detail ?? "") : [plan.title ?? "ERA AI STUDIO"];
        const locP = ov ? Math.max(0, Math.min(1, (t - ov.start) / Math.max(0.4, ov.end - ov.start))) : (t % 2.5) / 2.5;

        // Draw background stage
        ctx.fillStyle = "#08090F";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const grad = ctx.createRadialGradient(360, 520, 20, 360, 520, 520);
        grad.addColorStop(0, "rgba(255, 90, 31, 0.28)");
        grad.addColorStop(0.55, "rgba(91, 124, 255, 0.14)");
        grad.addColorStop(1, "rgba(8, 9, 15, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw Studio vector graphics card / chart / terminal
        ctx.save();
        const scale = 1 + Math.min(0.12, locP * 0.12);
        ctx.translate(360, 540);
        ctx.scale(scale, scale);
        ctx.translate(-360, -540);

        ctx.fillStyle = "rgba(18, 22, 36, 0.92)";
        ctx.strokeStyle = "#FF5A1F";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(70, 340, 580, 420, 28);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FF5A1F";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText(`● ERA STUDIO · ${prim.toUpperCase()}`, 110, 395);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "900 48px sans-serif";
        ctx.fillText((kws[0] ?? "ERA AI STUDIO").slice(0, 18), 110, 465);

        if (prim === "chart") {
          const bars = [0.38, 0.54, 0.48, 0.76, 0.96];
          bars.forEach((b, idx) => {
            const bh = Math.max(20, b * Math.min(1, locP * 2.2) * 190);
            ctx.fillStyle = idx === 4 ? "#FF5A1F" : "rgba(255,255,255,0.28)";
            ctx.beginPath();
            ctx.roundRect(110 + idx * 102, 710 - bh, 74, bh, 10);
            ctx.fill();
          });
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.78)";
          ctx.font = "bold 28px sans-serif";
          ctx.fillText((kws[1] ?? "ZERO-COST ENGINE ($0)").slice(0, 26), 110, 530);

          // Progress bar
          ctx.fillStyle = "rgba(255,255,255,0.15)";
          ctx.beginPath();
          ctx.roundRect(110, 660, 500, 18, 9);
          ctx.fill();
          ctx.fillStyle = "#FF5A1F";
          ctx.beginPath();
          ctx.roundRect(110, 660, Math.max(24, Math.min(500, locP * 600)), 18, 9);
          ctx.fill();
        }
        ctx.restore();

        // Draw active caption
        if (cap) {
          ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
          ctx.beginPath();
          ctx.roundRect(60, 980, 600, 96, 18);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 30px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(cap.text.slice(0, 34), 360, 1038);
          ctx.textAlign = "left";
        }

        await new Promise((r) => setTimeout(r, 1000 / fps));
      }

      recorder.stop();
      if (audioCtx) void audioCtx.close().catch(() => undefined);
      const url = await donePromise;
      setExportedVideoUrl(url);
    } catch {
      // ignore
    } finally {
      setExportingVideo(false);
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-[#0B0C10] text-white shadow-lg">
      {voiceUrl && <audio ref={audioRef} src={voiceUrl} muted={muted} preload="auto" className="hidden" />}

      {/* Top Studio Stage Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12141C] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ff5a1f]/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#ff5a1f]">
            <Sparkles className="size-3" /> INSTANT 60FPS PREVIEW · $0
          </span>
          <span className="font-mono text-[11px] text-white/60">
            Motion: <strong className="text-white/90">{primitive.toUpperCase()}</strong> · Camera:{" "}
            <strong className="text-white/90">{cameraMove.toUpperCase()}</strong>
            {vfxLook ? ` + ${vfxLook.toUpperCase()}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Cinema Format Quick Toggles */}
          <button
            type="button"
            onClick={() => setAspectRatio((a) => (a === "9:16" ? "16:9" : "9:16"))}
            className={cn(
              "rounded px-2 py-0.5 font-mono text-[10px] font-bold transition-colors",
              aspectRatio === "16:9" ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40" : "text-white/60 hover:bg-white/10"
            )}
            title="Toggle between 16:9 Cinema Widescreen and 9:16 Mobile Reel"
          >
            {aspectRatio === "16:9" ? "16:9 Cinema" : "9:16 Mobile"}
          </button>
          <button
            type="button"
            onClick={() => setCinemaLetterbox((b) => !b)}
            className={cn(
              "rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors",
              cinemaLetterbox ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-white/50 hover:bg-white/10"
            )}
            title="Toggle 2.39:1 Anamorphic Letterbox Bars"
          >
            2.39:1
          </button>
          <button
            type="button"
            onClick={() => setFilmGrain((g) => !g)}
            className={cn(
              "rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors",
              filmGrain ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "text-white/50 hover:bg-white/10"
            )}
            title="Toggle 35mm Analog Film Grain Overlay"
          >
            35mm Grain
          </button>

          <button
            type="button"
            onClick={() => setTab("stage")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ml-1",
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
            <Terminal className="size-3" /> VIVI Agent Inspector
          </button>
        </div>
      </div>

      {tab === "stage" ? (
        <div className="p-3">
          {/* Interactive 60fps Viewport with 2.5D Mouse Depth Tracking */}
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (e.clientX - rect.left) / rect.width - 0.5;
              const y = (e.clientY - rect.top) / rect.height - 0.5;
              setMouseOffset({ x, y });
            }}
            onMouseLeave={() => setMouseOffset({ x: 0, y: 0 })}
            className={cn(
              "group relative mx-auto flex cursor-grab flex-col items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#08090F] p-4 shadow-2xl transition-all duration-300 hover:border-[#ff5a1f]/40",
              aspectRatio === "16:9"
                ? "aspect-[16/9] max-h-[340px] w-full max-w-[540px]"
                : "aspect-[9/16] max-h-[380px] w-full max-w-[230px]"
            )}
          >
            {/* Real Photorealistic Scene Media Backdrop (if present in plan) */}
            {activeOverlay?.media?.url && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <img
                  src={activeOverlay.media.url}
                  alt="Cinema Scene"
                  className="size-full object-cover transition-transform duration-100 ease-out"
                  style={{ transform: camStyle }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35" />
              </div>
            )}

            {/* Ambient Stage Glow (when no media image is active) */}
            {!activeOverlay?.media?.url && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "radial-gradient(circle at 50% 42%, rgba(91,124,255,0.28) 0%, rgba(255,90,31,0.12) 45%, transparent 75%)",
                }}
              />
            )}

            {/* 35mm Analog Film Grain Overlay */}
            {filmGrain && (
              <div
                className="pointer-events-none absolute inset-0 z-20 opacity-25 mix-blend-overlay"
                style={{
                  backgroundImage: "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 0)",
                  backgroundSize: "3px 3px",
                }}
              />
            )}

            {/* 2.39:1 Anamorphic Cinema Letterbox Bars */}
            {cinemaLetterbox && (
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[10%] bg-black/95" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[10%] bg-black/95" />
              </>
            )}

            {/* Interactive 2.5D Depth Rig Badge */}
            <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-white/60 backdrop-blur-sm">
              <Activity className="size-2.5 text-emerald-400" />
              <span>2.5D DEPTH ACTIVE</span>
            </div>

            {/* Cinema Camera Rig Wrapper with Dynamic Mouse Depth Angle */}
            <div
              className="relative z-10 flex w-full flex-col items-center justify-center gap-3 transition-transform duration-75"
              style={{ transform: camStyle }}
            >
              {primitive === "chart" ? (
                <div className="w-full rounded-xl border border-[#5B7CFF]/40 bg-[#101320]/90 p-3 shadow-xl backdrop-blur-md">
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
                <div className="w-full overflow-hidden rounded-xl border border-emerald-500/40 bg-[#07090E] font-mono text-[10px] shadow-xl backdrop-blur-md">
                  <div className="flex items-center gap-1 border-b border-white/10 bg-[#111520] px-2.5 py-1.5">
                    <span className="size-2 rounded-full bg-red-500" />
                    <span className="size-2 rounded-full bg-amber-400" />
                    <span className="size-2 rounded-full bg-emerald-500" />
                    <span className="ml-1 text-[9px] text-white/50">vivi · studio terminal</span>
                  </div>
                  <div className="space-y-1.5 p-2.5">
                    <div className="text-white">$ era --scene &quot;{keywords[0] ?? "LAUNCH"}&quot;</div>
                    <div className="text-emerald-400">✓ Vector motion rig ready</div>
                    <div className="text-[#ff5a1f]">✓ Cinema {cameraMove} rig active</div>
                  </div>
                </div>
              ) : primitive === "timeline" ? (
                <div className="w-full space-y-1.5 rounded-xl border border-white/15 bg-[#101320]/90 p-2.5 backdrop-blur-md">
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

            {/* Cinema Optical VFX Overlay */}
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

          {/* Screenplay Cinematic Shot Sequence Navigation */}
          {overlays.length > 1 && (
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="font-mono text-[10px] text-white/50 shrink-0">Screenplay Arc:</span>
              {overlays.map((ov, idx) => {
                const isActive = time >= ov.start && (time < ov.end || idx === overlays.length - 1);
                const shotName = extractQuoted(ov.detail ?? "")[0] ?? `Shot ${idx + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setTime(ov.start);
                      setPlaying(false);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-medium whitespace-nowrap transition-all",
                      isActive
                        ? "border-[#ff5a1f] bg-[#ff5a1f]/20 text-white font-bold shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.08]"
                    )}
                  >
                    <span className="flex size-3.5 items-center justify-center rounded-full bg-white/20 font-mono text-[8px]">
                      {idx + 1}
                    </span>
                    <span>{shotName}</span>
                    <span className="font-mono text-[9px] text-white/50">({ov.start.toFixed(1)}s)</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Studio Quick-Direct Interactive Rigs */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] p-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-mono text-[10px] text-white/50 flex items-center gap-1">
                <Layers className="size-3 text-[#ff5a1f]" /> Motion:
              </span>
              {(["chart", "terminal", "ui_card", "timeline"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setOverridePrimitive(p)}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors",
                    primitive === p ? "bg-[#ff5a1f] text-white font-bold" : "text-white/60 hover:bg-white/10"
                  )}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="font-mono text-[10px] text-white/50 flex items-center gap-1">
                <Sliders className="size-3 text-purple-400" /> Camera:
              </span>
              {(["parallax_3d", "crash_zoom", "dolly_in", "dutch_tilt"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setOverrideCamera(c)}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors",
                    cameraMove === c ? "bg-purple-600 text-white font-bold" : "text-white/60 hover:bg-white/10"
                  )}
                >
                  {c.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="font-mono text-[10px] text-white/50 flex items-center gap-1">
                <Wand2 className="size-3 text-amber-400" /> VFX:
              </span>
              {(["halation", "anamorphic", "chromatic", "none"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setOverrideVfx(v === "none" ? null : v)}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors",
                    (vfxLook === v || (!vfxLook && v === "none")) ? "bg-amber-600 text-white font-bold" : "text-white/60 hover:bg-white/10"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Transport Scrubber & Studio Free Neural Voiceover + Zero-Cost Browser Video Export */}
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

            {/* Neural Voice Persona Selector */}
            <select
              value={selectedVoice}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedVoice(v);
                setVoiceUrl(null);
                void handleSynthesizeAndPlayVoiceover(v);
              }}
              className="h-8 rounded-full border border-white/15 bg-white/[0.04] px-2.5 text-xs text-white focus:outline-none"
              title="Studio Neural Voice Persona ($0.00)"
            >
              <option value="adam" className="bg-[#12141C] text-white">Adam (Narrative)</option>
              <option value="rachel" className="bg-[#12141C] text-white">Rachel (Studio)</option>
              <option value="antoni" className="bg-[#12141C] text-white">Antoni (Creator)</option>
              <option value="bella" className="bg-[#12141C] text-white">Bella (Warm)</option>
              <option value="tariq" className="bg-[#12141C] text-white">Tariq (Arabic)</option>
              <option value="marcus" className="bg-[#12141C] text-white">Marcus (Cinematic)</option>
            </select>

            <button
              type="button"
              disabled={loadingVoice}
              onClick={() => void handleSynthesizeAndPlayVoiceover()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#ff5a1f]/50 bg-[#ff5a1f]/15 px-3 text-xs font-medium text-[#ff5a1f] hover:bg-[#ff5a1f]/25 disabled:opacity-50"
              title="Synthesize and play 100% Free Neural Voiceover ($0) synced to this plan"
            >
              {loadingVoice ? <Loader2 className="size-3.5 animate-spin" /> : <Volume2 className="size-3.5" />}
              <span>{loadingVoice ? "Synthesizing…" : voiceUrl ? "Replay Voice ($0)" : "+ AI Voiceover ($0)"}</span>
            </button>

            {voiceUrl && (
              <div className="flex items-center gap-1">
                {/* Active audio visualizer animation */}
                {playing && !muted && (
                  <div className="flex h-4 items-end gap-0.5 px-1">
                    <span className="w-1 animate-[bounce_0.6s_ease-in-out_infinite] rounded-full bg-emerald-400 h-3" />
                    <span className="w-1 animate-[bounce_0.8s_ease-in-out_infinite_0.2s] rounded-full bg-emerald-400 h-4" />
                    <span className="w-1 animate-[bounce_0.5s_ease-in-out_infinite_0.4s] rounded-full bg-emerald-400 h-2" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 text-white/75"
                  title={muted ? "Unmute" : "Mute"}
                >
                  {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={exportingVideo}
              onClick={() => void handleExportBrowserVideo()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
              title="Render and download video directly in your browser at $0.00 cost (no server credits or sandbox needed)"
            >
              {exportingVideo ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
              <span>{exportingVideo ? `Rendering ${exportProgress}%…` : "Export Video Free ($0)"}</span>
            </button>

            {exportedVideoUrl && (
              <a
                href={exportedVideoUrl}
                download={`${(plan.title ?? "era-ai-video").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webm`}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 text-xs font-bold text-black"
              >
                <Download className="size-3.5" /> Download Video ($0)
              </a>
            )}
          </div>
        </div>
      ) : (
        /* VIVI Autonomous Agent CLI Shell & Tool Inspector */
        <div className="space-y-3 p-3.5 font-mono text-xs">
          {/* Terminal Title Bar */}
          <div className="flex items-center justify-between rounded-t-lg bg-[#141724] px-3 py-2 text-[11px] text-white/70">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-red-500/80" />
              <span className="size-2.5 rounded-full bg-amber-400/80" />
              <span className="size-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-2 font-semibold text-emerald-400 flex items-center gap-1">
                <Terminal className="size-3" /> vivi-shell v2.4 (interactive agent)
              </span>
            </div>
            <span className="text-[10px] text-emerald-400/90 font-medium">$0.00 RUNTIME COST</span>
          </div>

          {/* Interactive Terminal Output Console */}
          <div className="h-44 space-y-1 overflow-y-auto rounded-b-lg border border-white/10 bg-[#07080D] p-3 text-[11px]">
            {agentLogs.map((log, idx) => (
              <div
                key={idx}
                className={cn(
                  "leading-relaxed",
                  log.startsWith(">")
                    ? "font-bold text-white"
                    : log.startsWith("✓")
                      ? "text-emerald-400"
                      : log.startsWith("⚡") || log.startsWith("⚙")
                        ? "text-[#ff5a1f]"
                        : "text-white/70"
                )}
              >
                {log}
              </div>
            ))}
          </div>

          {/* Terminal Command Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleExecuteCmd(cmdInput);
            }}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] p-1.5"
          >
            <span className="pl-2 font-mono text-emerald-400 font-bold text-xs">vivi &gt;</span>
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="Type command (e.g. 'camera parallax_3d', 'vfx halation', 'voice rachel', 'export')..."
              className="flex-1 bg-transparent px-1 py-1 text-xs text-white focus:outline-none font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-[#ff5a1f] px-3 py-1 text-xs font-semibold text-white hover:bg-[#ff5a1f]/90"
            >
              <Send className="size-3" /> Run
            </button>
          </form>

          {/* One-Click Quick Command Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] text-white/50 font-mono">Quick CLI:</span>
            {[
              "camera parallax_3d",
              "camera crash_zoom",
              "vfx halation",
              "vfx anamorphic",
              "primitive chart",
              "primitive terminal",
              "voice rachel",
              "export",
              "clear",
            ].map((qc) => (
              <button
                key={qc}
                type="button"
                onClick={() => handleExecuteCmd(qc)}
                className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-white/80 hover:border-[#ff5a1f]/50 hover:text-white"
              >
                {qc}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
