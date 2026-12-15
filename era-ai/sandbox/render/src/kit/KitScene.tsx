import { useLayoutEffect, useRef } from "react";
import { continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as anton } from "@remotion/google-fonts/Anton";
import { loadFont as archivo } from "@remotion/google-fonts/Archivo";
import { loadFont as caveat } from "@remotion/google-fonts/Caveat";
import { loadFont as dmMono } from "@remotion/google-fonts/DMMono";
import { loadFont as dmSans } from "@remotion/google-fonts/DMSans";
import { loadFont as fraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as inter } from "@remotion/google-fonts/Inter";
import { loadFont as jetbrains } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as oswald } from "@remotion/google-fonts/Oswald";
import { loadFont as outfit } from "@remotion/google-fonts/Outfit";
import { loadFont as marker } from "@remotion/google-fonts/PermanentMarker";
import { loadFont as playfair } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as grotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { drawKitFrame, kitMeta, type KitLayer } from "./rushes-kit.js";
import type { RenderScene } from "../types";

/**
 * One of the 76 motion templates (Rushes 7.3, kit/rushes-kit.js), drawn full frame on a canvas. The templates are
 * frame-pure (every frame is built from scratch), so the preview and the render draw the same pixels. They are laid
 * out for the video's own size (they adapt to tall, square and wide frames) and play at their own speed; a scene longer
 * than its template holds the last frame.
 */

// The families the templates draw with (all OFL), loaded the first time a template is drawn, not with every render.
let fontsReady: Promise<unknown> | null = null;
export function loadKitFonts(): Promise<unknown> {
  const w = ["400", "500", "600", "700", "800", "900"] as const;
  const latin = { subsets: ["latin", "latin-ext"] as ("latin" | "latin-ext")[] };
  fontsReady ??= Promise.all([
    anton("normal", { weights: ["400"] as never, ...latin }),
    archivo("normal", { weights: [...w] as never, ...latin }),
    caveat("normal", { weights: ["400", "700"] as never, ...latin }),
    dmMono("normal", { weights: ["400", "500"] as never, ...latin }),
    dmSans("normal", { weights: [...w] as never, ...latin }),
    fraunces("normal", { weights: ["400", "600", "700", "900"] as never, ...latin }),
    fraunces("italic", { weights: ["400", "600"] as never, ...latin }),
    inter("normal", { weights: [...w] as never, ...latin }),
    jetbrains("normal", { weights: ["400", "500", "700"] as never, ...latin }),
    oswald("normal", { weights: ["400", "500", "600", "700"] as never, ...latin }),
    outfit("normal", { weights: [...w] as never, ...latin }),
    marker("normal", { weights: ["400"] as never, subsets: ["latin"] }),
    playfair("normal", { weights: ["400", "700", "900"] as never, ...latin }),
    playfair("italic", { weights: ["400", "700"] as never, ...latin }),
    grotesk("normal", { weights: ["400", "500", "600", "700"] as never, ...latin }),
  ].map((f) => f.waitUntilDone())).catch(() => null); // a font that fails falls back; the frame is still drawn
  return fontsReady;
}

/** The template frame for a scene frame: the template's own speed, held on its last frame. */
export function kitFrameAt(frame: number, fps: number, meta: { fps: number; durationInFrames: number }): number {
  return Math.max(0, Math.min(meta.durationInFrames - 1, Math.round((frame * meta.fps) / fps)));
}

export function KitScene({ scene }: { scene: RenderScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const layers = useRef<KitLayer[]>([]);
  const tpl = scene.template!;
  useLayoutEffect(() => {
    const canvas = ref.current;
    const meta = kitMeta(tpl.id, tpl.props);
    if (!canvas || !meta) return;
    const handle = delayRender(`template ${tpl.id}`);
    let live = true;
    void loadKitFonts().then(() => {
      if (!live) return continueRender(handle);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const layer = (i: number): KitLayer => {
          let l = layers.current[i];
          if (!l || l.canvas.width !== width || l.canvas.height !== height) {
            const c = document.createElement("canvas");
            c.width = width;
            c.height = height;
            l = { canvas: c, ctx: c.getContext("2d")! };
            layers.current[i] = l;
          }
          return l;
        };
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, height);
        try {
          drawKitFrame(ctx, tpl.id, tpl.props, kitFrameAt(frame, fps, meta), { width, height, fps: meta.fps, durationInFrames: meta.durationInFrames }, 1, layer);
        } catch (err) {
          console.error(`template ${tpl.id}: ${(err as Error)?.message ?? err}`);
        }
      }
      continueRender(handle);
    });
    return () => { live = false; };
  }, [frame, fps, width, height, tpl.id, tpl.props]);
  return <canvas ref={ref} width={width} height={height} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}
