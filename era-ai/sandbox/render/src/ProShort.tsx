import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, isArabic } from "./fonts";
import { Icon } from "./Icons";
import { parseFigure } from "./figure";
import type { RenderScene, RenderSpec, SceneIcon } from "./types";

/**
 * Era's "pro short-form" moves: the full-frame graphics top short-form editors cut to between talking-head shots.
 * Every design here is Era's own and drawn procedurally (no stock art, no fonts or textures from anywhere else).
 *
 *   WordCards   one or two words at a time on a paper card (cream, newsprint, kraft or ink), entering on a 3D tilt,
 *               the key word marked with a hand-drawn ring or scribbled underline
 *   NodeMap     an idea map that builds node by node on a receding grid floor (concepts around a centre idea)
 *   BigNumber   a figure that counts up over a glowing line that draws itself
 *   Cutout      the speaker cut out of the frame as a white-edged sticker over a colour field, a headline behind
 *
 * Each is a pure function of the frame (the same spec renders the same video), and reads the scene's keywords: the
 * plan quotes the words to show ('…'), Era's spec carries them as `keywords`.
 */

const lengthOf = (s: RenderScene, fps: number) => Math.max(1, Math.round((s.end - s.start) * fps));

/** A stable number in [0, 1) from a scene: the same scene always picks the same paper, ring and tilt. */
function seed(scene: RenderScene, salt = 0): number {
  const x = Math.sin((scene.start * 1000 + salt * 7919) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

type Paper = { bg: string; ink: string; mark: string; texture: "grain" | "newsprint" | "none" };
const PAPERS: Paper[] = [
  { bg: "#F2EBDD", ink: "#16140F", mark: "#E0362C", texture: "grain" },     // cream
  { bg: "#E9E6DF", ink: "#121212", mark: "#D7262B", texture: "newsprint" }, // newsprint
  { bg: "#C8A479", ink: "#1C140C", mark: "#FFFFFF", texture: "grain" },     // kraft
  { bg: "#1F35D8", ink: "#FFFFFF", mark: "#FFD23F", texture: "none" },      // ink blue
  { bg: "#111111", ink: "#F5F1E8", mark: "#FF5A1F", texture: "grain" },     // black card
];

/** Paper grain and newsprint columns, drawn with SVG filters and gradients (no image files). */
function PaperTexture({ paper, w, h, id }: { paper: Paper; w: number; h: number; id: string }) {
  if (paper.texture === "none") return null;
  return (
    <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
      <filter id={`g${id}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.16 0" />
      </filter>
      {paper.texture === "newsprint" && (
        <g opacity={0.22}>
          {Array.from({ length: 34 }, (_, i) => (
            <rect key={i} x={w * (0.06 + (i % 2) * 0.47)} y={h * (0.05 + Math.floor(i / 2) * 0.054)} width={w * (0.4 - ((i * 37) % 11) * 0.012)} height={h * 0.012} fill="#3A3A3A" rx={2} />
          ))}
        </g>
      )}
      <rect width={w} height={h} filter={`url(#g${id})`} />
    </svg>
  );
}

/** A hand-drawn ring around a word (a wobbly ellipse that draws itself on) or a scribbled underline. */
function HandMark({ kind, w, h, color, progress, wobble }: { kind: "ring" | "underline"; w: number; h: number; color: string; progress: number; wobble: number }) {
  const sw = Math.max(4, h * 0.075);
  let d: string;
  if (kind === "ring") {
    const pts: string[] = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 40) * Math.PI * 2 - 0.4; // a little past full circle: the pen overshoots like a real ring
      const r = 1 + 0.05 * Math.sin(a * 3 + wobble * 6) + 0.03 * Math.sin(a * 7 + wobble * 11);
      pts.push(`${(w / 2 + Math.cos(a) * (w * 0.58) * r).toFixed(1)},${(h / 2 + Math.sin(a) * (h * 0.78) * r).toFixed(1)}`);
    }
    d = `M${pts.join(" L")}`;
  } else {
    d = `M${-w * 0.04},${h * 1.02} C${w * 0.3},${h * (0.94 + wobble * 0.08)} ${w * 0.62},${h * 1.1} ${w * 1.05},${h * 0.98}`;
  }
  const len = kind === "ring" ? (w + h) * 2.2 : w * 1.2;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={len} strokeDashoffset={len * (1 - progress)} />
    </svg>
  );
}

/** The words to show: the scene's quoted keywords, split into short lines of at most two words. */
function cardLines(scene: RenderScene): string[] {
  const words = scene.keywords.join(" ").split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return [];
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 2) out.push(words.slice(i, i + 2).join(" "));
  return out;
}

/** The word the ring or underline marks: one starting with *, else the longest. */
function markIndex(lines: string[]): number {
  const star = lines.findIndex((l) => l.includes("*"));
  if (star >= 0) return star;
  let best = 0;
  lines.forEach((l, i) => { if (l.length > lines[best].length) best = i; });
  return best;
}

export function WordCards({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const paper = PAPERS[Math.floor(seed(scene) * PAPERS.length)];
  const lines = cardLines(scene).map((l) => l.replace(/\*/g, ""));
  const marked = markIndex(cardLines(scene));
  const tiltDir = seed(scene, 1) > 0.5 ? 1 : -1;
  // The card swings in on a 3D tilt and settles; it keeps drifting a touch so it never sits dead still.
  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 140 } });
  const tilt = (1 - enter) * 38 * tiltDir + Math.sin(frame / 22) * 1.2;
  const out = interpolate(frame, [len - 5, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cw = width * 0.86, ch = height * 0.8;
  // As big as fits: each line stays on one row of the card.
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const size = Math.min(min * 0.165, (cw * 0.8) / (longest * 0.56));
  // Lines appear one after another across the scene, the way the words are spoken.
  const step = Math.max(4, Math.floor((len - 8) / Math.max(1, lines.length)));
  const arabic = isArabic(lines.join(" "), spec.language);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0B0D", perspective: width * 1.6, opacity: out }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${paper.mark}22 0%, #0B0B0D 70%)` }} />
      <div style={{
        position: "absolute", left: (width - cw) / 2, top: (height - ch) / 2, width: cw, height: ch, backgroundColor: paper.bg,
        borderRadius: min * 0.025, overflow: "hidden", boxShadow: `${-tiltDir * min * 0.04}px ${min * 0.05}px ${min * 0.12}px rgba(0,0,0,0.6)`,
        transform: `rotateY(${tilt}deg) rotateX(${(1 - enter) * 10}deg) scale(${0.86 + 0.14 * enter})`, transformOrigin: tiltDir > 0 ? "left center" : "right center",
      }}>
        <PaperTexture paper={paper} w={cw} h={ch} id={`${Math.round(scene.start * 100)}`} />
        <div style={{
          position: "absolute", left: cw * 0.1, right: cw * 0.08, top: ch * 0.12, bottom: ch * 0.22, display: "flex", flexDirection: "column",
          justifyContent: "center", alignItems: arabic ? "flex-end" : "flex-start", gap: size * 0.12,
        }}>
          {lines.map((l, i) => {
            const t = frame - 3 - i * step;
            const s = spring({ frame: t, fps, config: { damping: 12, stiffness: 220 } });
            if (t < 0) return null;
            const markP = interpolate(t, [4, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            const textW = Math.min(cw * 0.84, l.length * size * 0.55);
            return (
              <div key={i} style={{ position: "relative", transform: `translateY(${(1 - s) * size * 0.35}px) scale(${0.9 + 0.1 * s})`, opacity: Math.min(1, s * 1.4) }}>
                <span style={{
                  fontFamily: arabic ? fonts.arabic : fonts.inter, fontWeight: 800, fontSize: size, lineHeight: 1.05, color: paper.ink,
                  letterSpacing: "-0.02em", direction: arabic ? "rtl" : "ltr", display: "block", position: "relative", zIndex: 1, whiteSpace: "nowrap",
                }}>{l}</span>
                {i === marked && (
                  <div style={{ position: "absolute", left: 0, top: 0, width: textW, height: size * 1.05, zIndex: i === marked && seed(scene, 2) > 0.5 ? 2 : 0 }}>
                    <HandMark kind={seed(scene, 2) > 0.5 ? "ring" : "underline"} w={textW} h={size * 1.05} color={paper.mark} progress={markP} wobble={seed(scene, 3)} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* A small brand-neutral corner mark, like a printed page's folio. */}
        <div style={{ position: "absolute", right: cw * 0.06, top: ch * 0.05, width: cw * 0.08, height: Math.max(3, ch * 0.006), background: paper.mark, opacity: 0.85 }} />
      </div>
    </AbsoluteFill>
  );
}

const NODE_ICONS: SceneIcon[] = ["heart", "star", "megaphone", "box", "phone", "tag"];

/** Branch i of n around the centre: spread over the upper arc (one branch sits straight above). */
function angleOf(i: number, n: number): number {
  if (n <= 1) return -Math.PI / 2;
  const from = (-155 * Math.PI) / 180, to = (-25 * Math.PI) / 180;
  return from + ((to - from) * i) / (n - 1);
}

export function NodeMap({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const accent = scene.palette.accent || "#FF5A1F";
  const kw = scene.keywords.length ? scene.keywords : ["idea"];
  // The last keyword is the centre idea; the ones before it are the branches (at most four).
  const centre = kw[kw.length - 1];
  const branches = kw.slice(0, -1).slice(0, 4);
  const icons = (scene.icons.length ? scene.icons : NODE_ICONS).slice(0);
  const out = interpolate(frame, [len - 5, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cx = width / 2, cy = height * 0.5;
  const R = min * 0.33;
  const nodeR = min * 0.085;
  const step = Math.max(4, Math.floor((len * 0.55) / Math.max(1, branches.length + 1)));
  const centreIn = spring({ frame: frame - 2, fps, config: { damping: 12, stiffness: 160 } });
  const mono = fonts.mono;
  const arabic = isArabic(kw.join(" "), spec.language);
  return (
    <AbsoluteFill style={{ backgroundColor: "#060607", opacity: out, overflow: "hidden" }}>
      {/* The grid floor recedes into the distance and slides slowly toward the viewer. */}
      <div style={{ position: "absolute", left: -width * 0.5, right: -width * 0.5, top: height * 0.52, height: height * 1.2, perspective: height * 0.7 }}>
        <div style={{
          width: "100%", height: "100%", transform: "rotateX(66deg)", transformOrigin: "top center",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.32) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.32) 2px, transparent 2px)",
          backgroundSize: `${min * 0.09}px ${min * 0.09}px`, backgroundPosition: `0 ${(frame * min * 0.004) % (min * 0.09)}px`,
          maskImage: "linear-gradient(to bottom, #000 0%, transparent 85%)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, transparent 85%)",
        }} />
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 46%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0) 55%)" }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {branches.map((_, i) => {
          const a = angleOf(i, branches.length);
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.95;
          const p = interpolate(frame - 4 - (i + 1) * step, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return <line key={i} x1={cx} y1={cy} x2={cx + (x - cx) * p} y2={cy + (y - cy) * p} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={Math.max(2, min * 0.004)} />;
        })}
      </svg>
      {branches.map((b, i) => {
        const a = angleOf(i, branches.length);
        const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.95;
        const s = spring({ frame: frame - 8 - (i + 1) * step, fps, config: { damping: 11, stiffness: 190 } });
        return (
          <div key={i} style={{ position: "absolute", left: x - nodeR, top: y - nodeR, width: nodeR * 2, opacity: s, transform: `scale(${0.4 + 0.6 * s})`, textAlign: "center" }}>
            <div style={{ width: nodeR * 2, height: nodeR * 2, borderRadius: "50%", background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${min * 0.04}px rgba(255,255,255,0.35)` }}>
              <Icon name={icons[i % icons.length]} size={nodeR * 1.15} color="#0A0A0A" strokeWidth={2} />
            </div>
            <div style={{ marginTop: nodeR * 0.3, marginLeft: -nodeR, width: nodeR * 4, fontFamily: arabic ? fonts.arabic : mono, fontWeight: 700, fontSize: min * 0.032, color: "#FFFFFF", letterSpacing: "0.12em", textTransform: arabic ? "none" : "uppercase" }}>{b}</div>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: cx - nodeR * 1.25, top: cy - nodeR * 1.25, width: nodeR * 2.5, opacity: centreIn, transform: `scale(${0.5 + 0.5 * centreIn})`, textAlign: "center" }}>
        <div style={{ width: nodeR * 2.5, height: nodeR * 2.5, borderRadius: "50%", background: accent, boxShadow: `0 0 ${min * 0.08}px ${accent}AA`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name="burst" size={nodeR * 1.4} color="#FFFFFF" strokeWidth={2.2} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: cy + nodeR * 1.6, textAlign: "center", opacity: centreIn, fontFamily: arabic ? fonts.arabic : mono, fontWeight: 700, fontSize: min * 0.05, color: "#FFFFFF", letterSpacing: "0.16em", textTransform: arabic ? "none" : "uppercase" }}>{centre}</div>
    </AbsoluteFill>
  );
}

export function BigNumber({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const accent = "#3BFF7A";
  const kw = scene.keywords.length ? scene.keywords : ["100%"];
  const figIdx = Math.max(0, kw.findIndex((k) => /\d/.test(k)));
  const fig = parseFigure(kw[figIdx]);
  const label = kw.filter((_, i) => i !== figIdx).join(" ");
  const count = interpolate(frame, [2, Math.min(len - 4, Math.round(fps * 0.9))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const shown = fig ? `${fig.prefix}${(fig.value * count).toLocaleString("en-US", { minimumFractionDigits: fig.decimals, maximumFractionDigits: fig.decimals })}${fig.suffix}` : kw[figIdx];
  const draw = interpolate(frame, [0, Math.min(len - 2, Math.round(fps * 1.1))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const out = interpolate(frame, [len - 5, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // A rising line with a few honest dips, drawn left to right.
  const pts = [0, 0.08, 0.05, 0.2, 0.16, 0.34, 0.3, 0.55, 0.5, 0.78, 1].map((v, i, a) => [width * (0.04 + 0.92 * (i / (a.length - 1))), height * (0.78 - v * 0.42)]);
  const d = `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" L")}`;
  const plen = width * 1.6;
  const punch = spring({ frame: frame - 1, fps, config: { damping: 10, stiffness: 200 } });
  const size = min * (shown.length > 9 ? 0.13 : 0.18);
  return (
    <AbsoluteFill style={{ backgroundColor: "#050806", opacity: out }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 70% 30%, ${accent}22 0%, rgba(0,0,0,0) 60%)` }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="nglow"><feGaussianBlur stdDeviation={min * 0.008} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1={0} x2={width} y1={height * (0.36 + i * 0.09)} y2={height * (0.36 + i * 0.09)} stroke="#FFFFFF" strokeOpacity={0.06} strokeWidth={2} />)}
        <path d={d} fill="none" stroke={accent} strokeWidth={Math.max(4, min * 0.009)} strokeLinejoin="round" strokeLinecap="round" filter="url(#nglow)" strokeDasharray={plen} strokeDashoffset={plen * (1 - draw)} />
      </svg>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: height * 0.2, flexDirection: "column", gap: min * 0.02 }}>
        <div style={{ fontFamily: fonts.archivo, fontSize: size, color: "#FFFFFF", transform: `scale(${0.8 + 0.2 * punch})`, letterSpacing: "-0.01em", textShadow: `0 0 ${min * 0.04}px ${accent}66` }}>{shown}</div>
        {label && <div style={{ fontFamily: fonts.mono, fontWeight: 700, fontSize: min * 0.042, color: accent, letterSpacing: "0.12em", textTransform: "uppercase", textAlign: "center", maxWidth: width * 0.8, lineHeight: 1.3, opacity: interpolate(frame, [6, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>{label}</div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Cutout({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const media = scene.media!;
  const src = media.file ? staticFile(media.file) : media.url;
  const fields = ["#FF4D2E", "#2E5BFF", "#FFD23F", "#16C47F", "#111111"];
  const field = scene.palette.accent && seed(scene) > 0.4 ? scene.palette.accent : fields[Math.floor(seed(scene, 4) * fields.length)];
  const light = (() => { const n = Number.parseInt(field.slice(1, 7), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55; })();
  const head = scene.keywords.join(" ");
  const pop = spring({ frame: frame - 1, fps, config: { damping: 11, stiffness: 180 } });
  const textIn = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 150 } });
  const rot = (seed(scene, 5) - 0.5) * 6 * (1 - pop) + Math.sin(frame / 18) * 0.6;
  const out = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const arabic = isArabic(head, spec.language);
  const size = Math.min(min * 0.22, (width * 0.9) / (Math.max(4, head.length) * 0.46));
  return (
    <AbsoluteFill style={{ backgroundColor: field, opacity: out, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 40%, rgba(255,255,255,0.18) 0%, rgba(0,0,0,0.25) 100%)" }} />
      {/* The headline sits behind the speaker, so the cut-out stands in front of the word. */}
      {head && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: height * 0.16 }}>
          <div style={{
            fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 0.95, textAlign: "center",
            color: light ? "#111111" : "#FFFFFF", textTransform: arabic ? "none" : "uppercase", opacity: textIn,
            transform: `translateY(${(1 - textIn) * size * 0.4}px) scale(${1 + (1 - textIn) * 0.2})`, padding: `0 ${width * 0.06}px`, direction: arabic ? "rtl" : "ltr",
          }}>{head}</div>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end" }}>
        <Img src={src} style={{
          width: width * 0.96, height: height * 0.7, objectFit: "contain", objectPosition: "bottom center", marginBottom: height * 0.04,
          transform: `translateY(${(1 - pop) * height * 0.25}px) rotate(${rot}deg) scale(${0.92 + 0.08 * pop})`,
          filter: `drop-shadow(0 ${min * 0.02}px ${min * 0.04}px rgba(0,0,0,0.35))`,
        }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** The pro short-form primitive a scene asks for, or null. */
export const PRO_PRIMITIVES = ["word_cards", "node_map", "big_number", "cutout"] as const;
export type ProPrimitive = (typeof PRO_PRIMITIVES)[number];
export function isPro(p: string | undefined): p is ProPrimitive {
  return Boolean(p && (PRO_PRIMITIVES as readonly string[]).includes(p));
}

export function ProScene({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const p = scene.primitive;
  if (p === "cutout" && scene.media?.file) return <Cutout scene={scene} spec={spec} />;
  if (p === "node_map") return <NodeMap scene={scene} spec={spec} />;
  if (p === "big_number") return <BigNumber scene={scene} spec={spec} />;
  return <WordCards scene={scene} spec={spec} />;
}
