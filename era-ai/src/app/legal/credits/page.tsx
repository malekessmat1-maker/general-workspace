import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";

export const metadata: Metadata = { title: "Video credits", description: "Credits for the stock footage used in Era AI's previews.", alternates: { canonical: "/legal/credits" } };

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
    </LegalPage>
  );
}
