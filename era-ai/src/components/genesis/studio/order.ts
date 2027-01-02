/**
 * Answers that arrive in another order than they were asked for. Every question takes a number; its answer counts only when no
 * later question has been answered yet. Without this a slow answer puts the page back to "still working" after the film is there.
 */
export function inOrder() {
  let asked = 0;
  let answered = 0;
  return () => {
    const n = ++asked;
    return () => {
      if (n < answered) return false;
      answered = n;
      return true;
    };
  };
}

/** For something asked again and again: a new question waits for the last answer, but not longer than `patience` ms. On a busy
 *  engine an answer takes longer than the time between two questions, and unanswered ones would pile up in front of each other. */
export function oneAtATime(ask: () => Promise<unknown>, patience = 5000, now: () => number = Date.now) {
  let since: number | null = null;
  return () => {
    if (since !== null && now() - since < patience) return false;
    const mine = (since = now());
    const over = () => { if (since === mine) since = null; };
    void ask().then(over, over);
    return true;
  };
}
