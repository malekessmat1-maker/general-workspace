import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockShots } from "@/content/stock";

export const metadata: Metadata = { title: "Photo credits", description: "Credits for the stock photography used in Era AI's previews.", alternates: { canonical: "/legal/credits" } };

export default function CreditsPage() {
  return (
    <LegalPage current="/legal/credits" title="Photo credits" intro="The footage stills behind our caption previews are stock photos from Pexels, used under the Pexels licence. The people shown are not Era AI customers.">
      <ul>
        {stockShots.map((s) => (
          <li key={s.id}>
            <a className="underline" href={s.source} target="_blank" rel="noreferrer">
              {s.alt}
            </a>
            {s.by ? ` — photo by ${s.by}` : ""} on Pexels
          </li>
        ))}
      </ul>
    </LegalPage>
  );
}
