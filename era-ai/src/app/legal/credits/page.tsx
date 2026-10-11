import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { stockClips } from "@/content/stock";
import { footage } from "@/content/hybrid";

export const metadata: Metadata = { title: "Video credits", description: "Credits for the stock footage used in Era AI's previews.", alternates: { canonical: "/legal/credits" } };

export default function CreditsPage() {
  return (
    <LegalPage current="/legal/credits" title="Video credits" intro="The footage in our previews is stock video: caption backgrounds from Pexels (Pexels licence) and the people in our motion samples from Mixkit (Mixkit free licence). All motion graphics, collages and illustrations are drawn by Era AI.">
      <h2>Caption backgrounds (Pexels)</h2>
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
      <h2>Motion samples (Mixkit)</h2>
      <ul>
        {Object.values(footage).map((c) => (
          <li key={c.id}>
            <a className="underline" href={c.source} target="_blank" rel="noreferrer">
              {c.alt}
            </a>{" "}
            on Mixkit
          </li>
        ))}
      </ul>
    </LegalPage>
  );
}
