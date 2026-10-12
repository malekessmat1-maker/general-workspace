import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";

const mixkitClips = [41290, 231, 805, 1711, 2385, 2957, 2960, 2963, 4451, 4531, 4705, 4805, 4855, 4863, 10442, 28287, 34469, 34487, 40369, 41272, 41291, 42308, 42310, 42319, 42323, 42648, 43925, 50117, 50422, 52193, 52317];

export const metadata: Metadata = { title: "Video credits", description: "Credits for the stock footage used in Era AI's previews and motion samples.", alternates: { canonical: "/legal/credits" } };

export default function CreditsPage() {
  return (
    <LegalPage current="/legal/credits" title="Video credits" intro="Most atmospheric footage behind our caption previews is stock video from Pexels, used under the Pexels licence; the creator shot used to compare caption looks is Mixkit clip 41290. The newsprint and torn-paper collages are drawn in code.">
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
        The homepage “Built to stop the scroll.” example is an illustrative edit cut from twelve Mixkit skateboarding and street clips under the same licence (clip numbers
        21420, 1368, 1366, 34384, 1364, 34389, 36498, 4568, 421, 34382, 1363, 1372 and 48684). The cut, speed ramps, grade, captions and end card were made for this site; the
        people shown are not named or affiliated with Era AI.
      </p>
    </LegalPage>
  );
}
