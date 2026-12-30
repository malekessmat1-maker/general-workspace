import { Check } from "lucide-react";
import { clock, type Checked, type Turn } from "./engine";

/** The same fault at three places is one sentence with three times. */
function same(found: Checked["found"]): [string, number[]][] {
  const out = new Map<string, number[]>();
  for (const f of found) out.set(f.text, [...(out.get(f.text) ?? []), ...(f.t === null ? [] : [f.t])]);
  return [...out].map(([text, times]) => [text, times.filter((t, n) => times.findIndex((x) => clock(x) === clock(t)) === n)]);
}

/**
 * One quiet line about the finished film: looked at and fine, something found (what, and where), being
 * looked at right now (a changed film is shown before that), or not looked at.
 * A film without faults can still name sentences to listen to.
 * What the last change already mentioned in the conversation is not said twice.
 */
export function CheckedLine({ checked, last, seek }: { checked: Checked; last?: Turn; seek: (s: number) => void }) {
  // by its code: the conversation may be in the customer's language, this line is not
  const said = new Set((last?.look_at ?? []).flatMap((l) => [l.text, `${l.code} ${l.t}`]));
  const fresh = checked.found.filter((f) => !said.has(f.text) && !said.has(`${f.code} ${f.t}`));
  const found = fresh.filter((f) => f.code !== "listen_to");
  const listen = fresh.filter((f) => f.code === "listen_to");
  const quiet = checked.state === "failed" && checked.found.some((f) => f.code !== "listen_to") && !found.length; // all of it was said already
  if (quiet && !listen.length) return null;
  return (
    <p data-testid="checked" data-state={checked.state} className="mt-3 text-sm text-muted">
      {checked.state === "passed" ? (
        <span className="inline-flex items-start gap-1.5"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> Checked automatically after it was made, and nothing was found. That check does not see everything: watch it once before you post it.</span>
      ) : checked.state === "looking" ? (
        "Being watched through right now. If something looks wrong, it will say so here."
      ) : checked.state === "unchecked" ? (
        "This version was not watched through automatically. Watch it once yourself before you post it."
      ) : quiet ? null : found.length ? (
        <>
          Watched through after it was made, and something stays to look at:{" "}
          {same(found).map(([text, times], n, all) => (
            <span key={text}>
              {text}{times.length ? " at " : ""}{times.map((t, k) => (
                <span key={t}>{k === 0 ? "" : k < times.length - 1 ? ", " : " and "}<button type="button" className="font-mono text-ink underline underline-offset-2" onClick={() => seek(t)}>{clock(t)}</button></span>
              ))}{n < all.length - 1 ? "; " : ". Tell me if you want it changed."}
            </span>
          ))}
        </>
      ) : (
        "The finished file did not pass its last test. Make it again before you post it."
      )}
      {listen.length ? ( // no fault, but only a person can say whether it still means what was meant
        <span data-testid="listen" className="mt-1 block">
          Please listen to {listen.length === 1 ? "this sentence" : "these sentences"} before you post it:
          {listen.map((f) => (
            <span key={`${f.t}${f.text}`} dir="auto" className="mt-1 block">
              <button type="button" className="font-mono text-ink underline underline-offset-2" onClick={() => seek(f.t ?? 0)}>{clock(f.t ?? 0)}</button> {f.text}
            </span>
          ))}
        </span>
      ) : null}
    </p>
  );
}
