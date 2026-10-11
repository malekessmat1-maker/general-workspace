import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";

export const metadata: Metadata = { title: "Photo credits", description: "Credits for the stock photography used in Era AI's previews.", alternates: { canonical: "/legal/credits" } };

export default function CreditsPage() {
  return (
    <LegalPage current="/legal/credits" title="Video credits" intro="The footage behind our caption previews is stock video from Pexels, used under the Pexels licence. The people shown are not Era AI customers.">
      <ul>
        {stockClips.map((c) => (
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
