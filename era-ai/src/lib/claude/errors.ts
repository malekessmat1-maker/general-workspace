/**
 * A failed Claude call. `billed` says whether Anthropic may have charged for it: a clear refusal
 * of the request (4xx) costs nothing; a timeout, a dropped connection or a 5xx might have been
 * processed, so the governor books the call at its worst-case cost.
 */
export class ClaudeCallError extends Error {
  readonly billed: "none" | "unknown";
  readonly status: number | undefined;
  constructor(message: string, billed: "none" | "unknown", status?: number) {
    super(message);
    this.name = "ClaudeCallError";
    this.billed = billed;
    this.status = status;
  }
}
