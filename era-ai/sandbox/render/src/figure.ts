/** "$138 million" → { prefix "$", value 138, suffix " MILLION" }; null when there is no number. */
export function parseFigure(text: string): { prefix: string; value: number; decimals: number; suffix: string } | null {
  const m = /^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(text.trim());
  if (!m) return null;
  const raw = m[2].replace(/,/g, "");
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  return { prefix: m[1], value, decimals: raw.includes(".") ? raw.split(".")[1].length : 0, suffix: m[3] };
}
