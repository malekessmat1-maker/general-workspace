/** Settings Era adds to a prompt for VIVI (b-roll, format, styles, sfx, DNA): sent, but never shown as the customer's words. */
const HINT_BLOCK = /^(B-roll|Format|Motion graphic style|Website sample style|Captions? template|Transitions?|SFX[^:\n]{0,12}|Clipping|Photos?|Extra footage|Reference[^:\n]{0,12}|ERA DNA)\s*[:—-]/i;

export function cleanPromptText(raw: string | undefined): string {
  return (raw ?? "")
    .split(/\n{2,}/)
    .filter((block) => !HINT_BLOCK.test(block.trim()))
    .join("\n\n")
    .trim();
}
