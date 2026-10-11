import { cn } from "@/lib/cn";

type Clip = { start: number; end: number; label: string };
type Track = { id: string; name: string; tone: string; clips: Clip[] };

const tracks: Track[] = [
  {
    id: "M1",
    name: "Motion",
    tone: "bg-track-motion",
    clips: [
      { start: 4, end: 14, label: "Logo reveal" },
      { start: 30, end: 41, label: "Sticker · 3× faster" },
      { start: 56, end: 72, label: "Animated chart" },
      { start: 84, end: 97, label: "End card" },
    ],
  },
  {
    id: "T1",
    name: "Captions",
    tone: "bg-track-caption",
    clips: [
      { start: 2, end: 22, label: "Punch · Pop" },
      { start: 23, end: 48, label: "Punch · Pop" },
      { start: 49, end: 74, label: "Punch · Karaoke" },
      { start: 75, end: 98, label: "Punch · Pop" },
    ],
  },
  {
    id: "V1",
    name: "Footage",
    tone: "bg-track-footage",
    clips: [
      { start: 0, end: 27, label: "A-cam_take03.mov" },
      { start: 27.4, end: 61, label: "B-roll_studio.mp4" },
      { start: 61.4, end: 100, label: "A-cam_take05.mov" },
    ],
  },
];

const ticks = Array.from({ length: 11 }, (_, i) => i * 10);

/**
 * Decorative edit timeline with a running playhead — the visual signature of
 * the brand (it mirrors the logo: stacked clips cut by a playhead).
 */
export function HeroTimeline() {
  return (
    <div aria-hidden className="container-era pb-16 md:pb-24">
      <div className="frame overflow-hidden bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="t-label text-muted">Timeline — Episode_12_final</span>
          <span className="t-label hidden text-muted sm:inline">00:00:42:16 / 00:01:00:00</span>
        </div>
        <div className="relative grid grid-cols-[3.25rem_1fr] sm:grid-cols-[7rem_1fr]">
          {/* Ruler */}
          <div className="border-b border-r border-line" />
          <div className="relative h-7 border-b border-line">
            {ticks.map((t) => (
              <span key={t} className="absolute top-0 h-full border-l border-line" style={{ left: `${t}%` }}>
                <span className="ml-1.5 hidden font-mono text-[10px] leading-7 text-muted sm:inline">00:{String(Math.round(t * 0.6)).padStart(2, "0")}</span>
              </span>
            ))}
          </div>

          {tracks.map((track) => (
            <div key={track.id} className="contents">
              <div className="flex items-center gap-2 border-b border-r border-line px-2 py-2 last:border-b-0 sm:px-3">
                <span className="font-mono text-[11px] text-ink">{track.id}</span>
                <span className="hidden text-xs text-muted sm:inline">{track.name}</span>
              </div>
              <div className="relative h-10 border-b border-line sm:h-12">
                {track.clips.map((clip) => (
                  <span
                    key={clip.start}
                    className={cn("absolute inset-y-1.5 flex items-center overflow-hidden rounded-[3px] px-2", track.tone)}
                    style={{ left: `${clip.start}%`, width: `${clip.end - clip.start}%` }}
                  >
                    <span className="truncate font-mono text-[10px] text-white/90 sm:text-[11px]">{clip.label}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}

          {/* Playhead spans ruler + tracks, offset past the header column */}
          <div className="pointer-events-none absolute inset-y-0 left-[3.25rem] right-0 sm:left-[7rem]">
            {/* Full-width runner translated by its own width: compositor-only, no layout per frame. */}
            <span className="absolute inset-0" style={{ transform: "translateX(70%)", animation: "playhead 14s linear infinite" }}>
              <span className="absolute inset-y-0 left-0 w-px bg-accent" />
              <span className="absolute -left-[5px] -top-px size-0 border-x-[5.5px] border-t-[7px] border-x-transparent border-t-accent" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
