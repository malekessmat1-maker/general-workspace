"use client";

import { PodcastComposition } from "@/components/demo/PodcastComposition";
import type { CaptionLook } from "@/components/previews/CaptionPreview";
import { MotionStyleScene } from "@/components/motion/MotionStyleScene";
import { VideoLayer } from "@/components/previews/VideoLayer";
import type { Template } from "@/content/templates";
import { cn } from "@/lib/cn";

const libraryCaptions: CaptionLook = { style: "highlight", animation: "pop", textColor: "#FFFFFF", highlightColor: "#DAC898", size: "m", position: "bottom", wordsPerLine: "few" };

/**
 * The preview for one template: its sample edit (licensed footage + Era
 * graphics) or its live code-drawn scene. Footage stays on its poster until
 * `playing`, so grids don't decode dozens of videos at once.
 */
export function TemplatePreview({ template, playing = true, ratio = "9/16", className }: { template: Template; playing?: boolean; ratio?: string; className?: string }) {
  if (template.media === "graphic") {
    return <MotionStyleScene scene={template.scene} ratio={ratio} still={!playing} className={className} />;
  }
  if (template.live === "podcast") {
    return (
      <div className={cn("relative isolate w-full overflow-hidden bg-screen", className)} style={{ aspectRatio: ratio }}>
        <PodcastComposition captions={libraryCaptions} types={template.types.length ? ["type1", "type2", "type3"] : []} active={playing} className="absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-none" />
      </div>
    );
  }
  return (
    <div className={cn("relative isolate w-full overflow-hidden bg-screen", className)} style={{ aspectRatio: ratio }}>
      <VideoLayer
        clip={{ id: template.id, src: template.src, poster: template.poster, alt: "", source: "", hasWebm: true }}
        paused={!playing}
        className="absolute inset-0 size-full object-cover"
      />
    </div>
  );
}
