import type { ComponentProps } from "react";
import type { CaptionScene } from "@/content/stock";
import { Monitor } from "./Monitor";

/** Deterministic jagged edge for torn paper, as a clip-path polygon. */
function tornEdge(edge: "top" | "bottom", seed: number, depth = 5): string {
  const pts: string[] = [];
  let s = seed;
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let x = 0; x <= 100; x += 2.5) {
    const y = rand() * depth;
    pts.push(edge === "top" ? `${x}% ${y}%` : `${x}% ${100 - y}%`);
  }
  return edge === "top"
    ? `polygon(${pts.join(",")},100% 100%,0% 100%)`
    : `polygon(0% 0%,100% 0%,${pts.reverse().join(",")})`;
}

const columnText =
  "The city kept its lights on long after the last train. Somewhere between the rain and the radio, people wrote the things they could not say out loud. Letters were folded twice, kept in coat pockets, and read again on the walk home. ";

function Newsprint() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 bg-[#cfccc4] [container-type:inline-size]">
      <div className="absolute inset-x-[5%] top-[5%] border-b border-black/40 pb-[1.5%] text-center font-serif text-[9cqw] font-bold leading-none tracking-[-0.02em] text-black/70">The Evening Post</div>
      <div className="absolute inset-x-[5%] top-[17%] bottom-0 columns-3 gap-[4%] text-justify font-serif text-[2.6cqw] leading-[1.3] text-black/55">
        {columnText.repeat(8)}
      </div>
      {/* Black torn paper: where the captions sit. */}
      <div className="absolute inset-x-[-4%] bottom-[-2%] h-[60%] rotate-[-3deg] drop-shadow-[0_-6px_10px_rgba(0,0,0,0.35)]">
        <div className="size-full bg-[#121212]" style={{ clipPath: tornEdge("top", 7, 6) }} />
      </div>
    </div>
  );
}

function TornNote({ text }: { text: string }) {
  return (
    <div aria-hidden className="absolute inset-x-[-3%] top-[-2%] h-[30%] rotate-[2deg] drop-shadow-[0_8px_12px_rgba(0,0,0,0.35)] [container-type:inline-size]">
      <div className="flex size-full items-center justify-center bg-[#efe9dc] pt-[2%]" style={{ clipPath: tornEdge("bottom", 3, 14) }}>
        <span className="font-serif text-[6cqw] italic text-[#2a2620]">{text}</span>
      </div>
    </div>
  );
}

/**
 * A monitor dressed with a caption look's own background: an atmospheric loop,
 * optionally with a torn-paper collage, or a code-drawn newsprint page.
 */
export function SceneMonitor({
  scene,
  paused,
  note = "notes to self —",
  children,
  ...rest
}: { scene: CaptionScene; paused?: boolean; note?: string } & Omit<ComponentProps<typeof Monitor>, "video" | "videoPaused" | "photo" | "subject">) {
  return (
    <Monitor {...rest} video={scene.clip} videoPaused={paused} subject={false}>
      {scene.shade ? <div aria-hidden className="absolute inset-0 -z-10 bg-black" style={{ opacity: scene.shade }} /> : null}
      {scene.paper === "newsprint" && <Newsprint />}
      {scene.paper === "top" && <TornNote text={note} />}
      {children}
    </Monitor>
  );
}
