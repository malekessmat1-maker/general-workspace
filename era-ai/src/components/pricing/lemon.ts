"use client";

type LemonSqueezyEvent = { event: string };
type LemonSqueezyGlobal = { Setup: (o: { eventHandler: (e: LemonSqueezyEvent) => void }) => void; Url: { Open: (url: string) => void; Close: () => void } };

let lemonLoad: Promise<LemonSqueezyGlobal> | null = null;

/** Loads Lemon.js once (from Lemon Squeezy's CDN, as they require) and returns its global. */
export function loadLemon(): Promise<LemonSqueezyGlobal> {
  lemonLoad ??= new Promise<LemonSqueezyGlobal>((resolve, reject) => {
    const w = window as unknown as { createLemonSqueezy?: () => void; LemonSqueezy?: LemonSqueezyGlobal };
    const ready = () => {
      w.createLemonSqueezy?.();
      if (w.LemonSqueezy) resolve(w.LemonSqueezy);
      else reject(new Error("Lemon.js unavailable"));
    };
    if (w.LemonSqueezy) return ready();
    const el = document.createElement("script");
    el.src = "https://app.lemonsqueezy.com/js/lemon.js";
    el.defer = true;
    el.onload = ready;
    el.onerror = () => reject(new Error("Lemon.js failed to load"));
    document.body.appendChild(el);
  }).catch((err) => {
    lemonLoad = null;
    throw err;
  });
  return lemonLoad;
}

