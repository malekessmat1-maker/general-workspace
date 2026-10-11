import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";

const mixkitClips = [231, 805, 1711, 2385, 2960, 2963, 4805, 34487, 40369, 41272, 42319, 42323, 42648, 52193, 52317];

export const metadata: Metadata = { title: "Video credits", description: "Credits for the stock footage used in Era AI's previews and motion samples.", alternates: { canonical: "/legal/credits" } };

export default function CreditsPage() {
  return (
    <LegalPage current="/legal/credits" title="Video credits" intro="The atmospheric footage behind our caption previews is stock video from Pexels, used under the Pexels licence. The newsprint and torn-paper collages are drawn in code.">
      <ul>
        {Object.values(stockClips).map((c) => (
          <li key={c.id}>
            <a className="underline" href={c.source} target="_blank" rel="noreferrer">
              {c.alt}
            </a>{" "}
            on Pexels
          </li>
        ))}
      </ul>
      <h2>Motion samples</h2>
      <p>
        The real-footage motion samples and the homepage wall use free clips from Mixkit under the{" "}
        <a className="underline" href="https://mixkit.co/license/#videoFree" target="_blank" rel="noreferrer">
          Mixkit Stock Video Free License
        </a>
        . Every graphic and animation on top of them is original to Era AI. Clip numbers: {mixkitClips.join(", ")}.
      </p>
    </LegalPage>
  );
}
