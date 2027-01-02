/**
 * The editor's machine goes to sleep when nobody has used it for a few minutes, and the first call wakes it. That can take
 * two minutes, so a call that finds it asleep waits here, together with all the others, instead of failing.
 */
const PATIENCE = 120_000;
const EVERY = 3_000;
/** It may be asleep when nothing was heard of it for this long (it stays up for 300 s). */
const MAY_SLEEP = 240_000;

type Tools = { now?: () => number; sleep?: (ms: number) => Promise<void> };

export function waker(knock: () => Promise<boolean>, tools: Tools = {}) {
  const now = tools.now ?? Date.now;
  const sleep = tools.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const listeners = new Set<() => void>();
  let heard = -Infinity; // when it last answered
  let gaveUp = false; // two minutes were not enough: now it is a fault, and the pages say so
  let waking: Promise<boolean> | null = null;
  let shown = false;
  const show = (on: boolean) => {
    if (shown === on) return;
    shown = on;
    listeners.forEach((l) => l());
  };

  async function wake(): Promise<boolean> {
    const until = now() + PATIENCE;
    for (;;) {
      if (await knock()) {
        heard = now();
        return true;
      }
      show(true); // only once it really did not answer
      if (now() + EVERY >= until) {
        gaveUp = true;
        return false;
      }
      await sleep(EVERY);
    }
  }

  return {
    /** Something came back from the editor. */
    answered() {
      heard = now();
      gaveUp = false;
    },
    mayBeAsleep: () => !gaveUp && now() - heard > MAY_SLEEP,
    /** True once it answers, false when it did not within two minutes. */
    ready(): Promise<boolean> {
      waking ??= wake().finally(() => {
        waking = null;
        show(false);
      });
      return waking;
    },
    isWaking: () => shown,
    listen(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}
