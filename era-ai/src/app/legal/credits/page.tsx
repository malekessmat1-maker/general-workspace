import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { STOCK_SOURCES } from "@/components/legal/StockCredit";
import { looks } from "@/content/looks";
import { stockClips } from "@/content/stock";

/** Mixkit clips in the looks gallery (public/looks). */
const lookMixkit = [34389, 2385, 10442, 40369, 33906, 44541, 231, 34384, 4531, 34469, 805, 48684, 4451, 2955, 2957, 2960, 49647, 42306, 42308, 42310, 41541, 4805];

const mixkitClips = [41290, 231, 805, 1711, 2385, 2957, 2960, 2963, 4451, 4531, 4705, 4805, 4855, 4863, 10442, 28287, 34469, 34487, 40369, 41272, 41291, 42308, 42310, 42319, 42323, 42648, 43925, 44028, 50117, 50422, 52193, 52317];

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
      <h2 id="stock-b-roll">Stock b-roll in your edits</h2>
      <p>
        When stock b-roll is on, short cutaways are found for your edit from these sources, each under its own licence. Every clip placed in an edit keeps its credit
        (author, licence and page), so you can list it with your video.
      </p>
      <ul>
        {STOCK_SOURCES.map((s) => (
          <li key={s.name}>
            <a className="underline" href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
            {s.name === "Pixabay" ? " (Pixabay Content License)" : null}
            {s.name === "Pexels" ? " (Pexels License)" : null}
            {s.name === "Wikimedia Commons" ? " (public domain, CC0 or CC BY only; CC BY clips credit their author)" : null}
            {s.name === "Prelinger Archives" ? " (public domain)" : null}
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
        The homepage “Every motion type. One edit.” example is an illustrative edit cut from thirteen Mixkit skateboarding and street clips under the same licence (clip numbers
        21420, 1368, 1366, 34384, 1364, 34389, 36498, 4568, 421, 34382, 1363, 1372 and 48684). The cut, speed ramps, grade, captions and end card were made for this site; the
        people shown are not named or affiliated with Era AI.
      </p>
      <h2>Looks</h2>
      <p>
        The {looks.length} looks on the homepage are illustrative edits made for this site. They use Mixkit clips under the same licence ({lookMixkit.join(", ")}) and one Pexels clip
        under the Pexels licence (
        <a className="underline" href="https://www.pexels.com/video/18322074/" target="_blank" rel="noreferrer">
          palm trees at sunset
        </a>
        , in Film Burn). Grades, effects, titles and transitions were made for this site; titles and captions in them are fictional, and the people shown are not named or
        affiliated with Era AI.
      </p>
    </LegalPage>
  );
}
