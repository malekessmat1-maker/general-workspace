"use client";
// Heavy below-the-fold work (WebGL scenes, video downloads) waits until the opening
// sequence is over, so shader compiles and decoders never stutter the card flight.
let open = false;
const waiters = new Set<() => void>();

export function releaseIntroGate() {
  if (open) return;
  open = true;
  waiters.forEach((cb) => cb());
  waiters.clear();
}

/** Runs `cb` once the intro is done (immediately if it already is). Returns an unsubscribe. */
export function afterIntro(cb: () => void) {
  if (open) {
    cb();
    return () => {};
  }
  waiters.add(cb);
  return () => waiters.delete(cb);
}

// Safety net: never hold the page's media back for long, whatever happens to the intro.
if (typeof window !== "undefined") window.setTimeout(releaseIntroGate, 20000);
