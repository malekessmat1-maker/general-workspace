import { createHash } from "node:crypto";
import type { RenderAspect, SceneMedia, SceneMediaRequest } from "../../../sandbox/render/src/types.ts";

/**
 * AI images for cutaways that stock search couldn't fill, at no cost: Cloudflare Workers AI (Flux.1 Schnell,
 * free daily allowance) when configured, otherwise a free Pollinations.ai image URL.
 *
 *   - only photo and video requests are generated, never logos (brand marks are their owners');
 *   - at most `MAX_GENERATED` per render;
 *   - stored images are kept in the customer's private storage, keyed by model, shape and request, and
 *     reused: a retried or repeated render never makes the same picture twice.
 *
 * Nothing here throws: an image that can't be made leaves the scene as it was.
 */

export const MAX_GENERATED = 3;

/** Where generated images live: private Blob storage (or local disk in development), behind these two calls. */
export type ImageStore = {
  exists(key: string): Promise<boolean>;
  save(key: string, bytes: Buffer, contentType: string): Promise<void>;
};

export type ImageGenerator = (want: SceneMediaRequest, aspect: RenderAspect) => Promise<SceneMedia | undefined>;

/** What the image model is asked for: a photograph of the request, filling the frame, with no text or logos (captions and type go on top). */
export function imagePrompt(query: string): string {
  return `A photorealistic, high-quality editorial photograph of: ${query.trim()}. Natural light, sharp focus, cinematic composition that fills the frame. No text, no captions, no watermarks, no logos.`;
}

export function generatedKey(userId: string, model: string, aspect: RenderAspect, query: string): string {
  const id = createHash("sha256").update(`${model}\n${aspect}\n${query.trim().toLowerCase()}`).digest("hex").slice(0, 32);
  return `results/${userId}/generated/${id}.png`;
}

export const ZERO_COST_CREDIT = "AI-generated image (Zero-Cost Pollinations / Flux)";

const ASPECT_DIMENSIONS: Record<RenderAspect, { width: number; height: number }> = {
  "9:16": { width: 768, height: 1344 },
  "16:9": { width: 1344, height: 768 },
  "4:5": { width: 896, height: 1120 },
  "1:1": { width: 1024, height: 1024 },
};

/** Direct zero-cost streaming image URL via Pollinations.ai (100% free, no keys, no limits). */
export function pollinationsImageUrl(promptText: string, aspect: RenderAspect = "1:1"): string {
  const dims = ASPECT_DIMENSIONS[aspect] ?? ASPECT_DIMENSIONS["1:1"];
  const encoded = encodeURIComponent(promptText.trim());
  return `https://image.pollinations.ai/p/${encoded}?width=${dims.width}&height=${dims.height}&nologo=true`;
}

/**
 * Zero-cost AI image generator for Era's render pipeline:
 * 1. Tries Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell, 10,000 free neurons/day) if CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN + store are configured.
 * 2. Otherwise returns a direct 100% free Pollinations.ai image URL (no keys, no signup, $0 cost).
 */
export function createZeroCostImageGenerator(opts?: {
  cfAccountId?: string;
  cfApiToken?: string;
  store?: ImageStore;
  userId?: string;
  fetch?: typeof fetch;
}): ImageGenerator {
  const doFetch = opts?.fetch ?? globalThis.fetch;
  return async (want, aspect) => {
    if (want.kind === "logo" || !want.query.trim()) return undefined;
    const prompt = imagePrompt(want.query);

    if (opts?.cfAccountId && opts?.cfApiToken && opts?.store && opts?.userId) {
      try {
        const key = generatedKey(opts.userId, "cf-flux-1-schnell", aspect, want.query);
        if (await opts.store.exists(key)) {
          return { kind: "photo", url: "", key, credit: "AI-generated image (Cloudflare Workers AI Flux.1 Schnell)" };
        }
        const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(opts.cfAccountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
        const res = await doFetch(cfUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${opts.cfApiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt, num_steps: 4 }),
          signal: AbortSignal.timeout(20_000),
        });
        if (res.ok) {
          const json = (await res.json()) as { result?: { image?: string } };
          if (json.result?.image) {
            await opts.store.save(key, Buffer.from(json.result.image, "base64"), "image/png");
            return { kind: "photo", url: "", key, credit: "AI-generated image (Cloudflare Workers AI Flux.1 Schnell)" };
          }
        }
      } catch {
        // Fall through to Pollinations zero-cost URL
      }
    }

    return {
      kind: "photo",
      url: pollinationsImageUrl(prompt, aspect),
      credit: ZERO_COST_CREDIT,
    };
  };
}

