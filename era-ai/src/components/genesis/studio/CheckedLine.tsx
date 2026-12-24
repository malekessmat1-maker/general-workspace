import { Check } from "lucide-react";
import { clock, type Checked, type Turn } from "./engine";

/**
 * One quiet line about the finished film: looked at and fine, something found (what, and where), being
 * looked at right now (a changed film is shown before that), or not looked at.
 * What the last change already mentioned in the conversation is not said twice.
 */
export function CheckedLine({ checked, last, seek }: { checked: Checked; last?: Turn; seek: (s: number) => void }) {
  // by its code: the conversation may be in the customer's language, this line is not
  const said = new Set((last?.look_at ?? []).flatMap((l) => [l.text, `${l.code} ${l.t}`]));
  const found = checked.found.filter((f) => !said.has(f.text) && !said.has(`${f.code} ${f.t}`));
  if (checked.state === "failed" && checked.found.length && !found.length) return null;
  return (
    <p data-testid="checked" data-state={checked.state} className="mt-3 text-sm text-muted">
      {checked.state === "passed" ? (
        <span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-4 text-success" /> Watched through after it was made. No faults found.</span>
      ) : checked.state === "looking" ? (
        "Being watched through right now. If something looks wrong, it will say so here."
      ) : checked.state === "unchecked" ? (
        "This version was not watched through automatically. Watch it once yourself before you post it."
      ) : found.length ? (
        <>
          Watched through after it was made, and something stays to look at:{" "}
          {found.map((f, n) => (
            <span key={`${f.t}${f.text}`}>
              {f.text}{f.t === null ? "" : <> at <button type="button" className="font-mono text-ink underline underline-offset-2" onClick={() => seek(f.t!)}>{clock(f.t)}</button></>}{n < found.length - 1 ? ", " : ". Tell me if you want it changed."}
            </span>
          ))}
        </>
      ) : (
        "The finished file did not pass its last test. Make it again before you post it."
      )}
    </p>
  );
}
