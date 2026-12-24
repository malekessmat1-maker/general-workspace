import type { Reason } from "./engine";
import { isArabic, sentence } from "./language";

const ABOUT: Record<string, [string, string]> = {
  opening: ["The beginning", "البداية"],
  left_out: ["What was left out", "اللي فضل بره"],
  look: ["The look", "الشكل"],
  captions: ["The captions", "الكابشن"],
  pictures: ["The graphics", "الرسومات"],
  music: ["The music", "المزيكا"],
  ending: ["The ending", "النهاية"],
};

/** Why the film is the way it is: the reasons that were written down when it was made, in the customer's language. */
export function WhyLine({ why }: { why: Reason[] }) {
  const arabic = why.some((w) => isArabic(w.text)); // the engine's own words: what it quotes does not count
  return (
    <details className="text-sm" data-testid="why">
      <summary className="cursor-pointer text-muted">{arabic ? "ليه الفيديو طلع كده" : "Why it is edited this way"}</summary>
      <dl dir={arabic ? "rtl" : "ltr"} className="mt-3 flex flex-col gap-3 border-y border-line py-3">
        {why.map((w) => (
          <div key={w.about}>
            <dt className="text-xs text-muted">{ABOUT[w.about]?.[arabic ? 1 : 0] ?? w.about}</dt>
            <dd className="mt-0.5">{sentence(w.text)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
