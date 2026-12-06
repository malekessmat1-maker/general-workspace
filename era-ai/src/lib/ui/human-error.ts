/**
 * What the user sees when something fails. Era's API routes already answer with a plain-English `error`, and the
 * client helpers throw that message: it passes through. Anything else (the browser's "Failed to fetch", a JSON parse
 * error from an HTML error page, "HTTP 502", a stack trace, an internal service's name) is replaced with a calm
 * message, so no raw error or vendor name ever reaches the screen.
 */

const OFFLINE = "You seem to be offline. Check your connection and try again.";
const GENERIC = "Something went wrong on our side. Please try again.";

const TECHNICAL: RegExp[] = [
  /failed to fetch|networkerror|load failed|network request failed|err_|econn|etimedout|socket/i,
  /unexpected (token|end of json)|json\.parse|is not valid json|syntaxerror/i,
  /\bhttp\s*\d{3}\b|status code \d{3}|^\d{3}\b/i,
  /typeerror|referenceerror|cannot read propert|undefined is not|null is not|is not a function/i,
  /\bat \S+ \(|\n\s+at /, // stack frames
  /\b(epoch|modal|convex|supabase|anthropic|claude|openai|fal\.ai|cloudflare|r2:\/\/|vercel|qwen|chatterbox|ffmpeg|chromium|puppeteer|playwright|exit code|exited with)\b/i,
  /aborterror|the operation was aborted|timeout/i,
];

export function humanError(err: unknown, fallback = GENERIC): string {
  const msg = (err instanceof Error ? err.message : typeof err === "string" ? err : "").trim();
  if (!msg) return fallback;
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
    return typeof navigator !== "undefined" && navigator.onLine === false ? OFFLINE : "We couldn't reach Era. Check your connection and try again.";
  }
  if (/aborterror|the operation was aborted|timeout/i.test(msg)) return "That took too long. Please try again.";
  if (msg.length > 220 || TECHNICAL.some((re) => re.test(msg))) return fallback;
  return msg;
}
