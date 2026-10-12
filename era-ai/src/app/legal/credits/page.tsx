import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";

const mixkitClips = [231, 805, 1711, 2385, 2957, 2960, 2963, 4451, 4531, 4705, 4805, 4855, 4863, 10442, 28287, 34469, 34487, 40369, 41272, 41291, 42308, 42310, 42319, 42323, 42648, 43925, 50117, 50422, 52193, 52317];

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
        The real-footage motion samples and the homepage wall use free clips from Mixkit (samples marked “Generated” use no footage) under the{" "}
        <a className="underline" href="https://mixkit.co/license/#videoFree" target="_blank" rel="noreferrer">
          Mixkit Stock Video Free License
        </a>
        . Every graphic and animation on top of them is original to Era AI. Clip numbers: {mixkitClips.join(", ")}.
      </p>
      <h2>Featured edit</h2>
      <p>
        The homepage “Five shots. One clean edit.” example is an illustrative edit cut from five Mixkit clips under the same licence: a ceramic artist modelling pottery
        (1973), moulding a clay pot close-up (32085), moulding on the wheel (32103), a clay pot spinning on the wheel (32170) and a potter at the wheel (32107). The cut,
        grade, titles and end card were made for this site; the studio and people are not named or affiliated with Era AI.
      </p>
    </LegalPage>
  );
}
