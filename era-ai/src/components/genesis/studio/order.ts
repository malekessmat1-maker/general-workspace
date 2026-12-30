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
