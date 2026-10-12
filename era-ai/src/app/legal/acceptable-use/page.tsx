import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Acceptable use policy", description: "What you can't create or do with Era AI.", alternates: { canonical: "/legal/acceptable-use" } };

export default function AcceptableUsePage() {
  return (
    <LegalPage current="/legal/acceptable-use" title="Acceptable use policy" intro="This applies to everything you send to Era and everything you make with it: the website, chat, API, MCP server and connected apps.">
      <section>
        <h2>Don’t use Era to create, upload or share</h2>
        <ul>
          <li>Anything illegal, or that helps someone break the law.</li>
          <li>Sexual content involving minors, in any form. We report it to the authorities.</li>
          <li>Sexually explicit content, or intimate images of real people without their consent.</li>
          <li>Content that threatens, harasses, bullies or encourages violence or self-harm.</li>
          <li>Hate content that attacks people for protected characteristics.</li>
          <li>Deceptive impersonation of real people, including deepfakes meant to mislead, fake endorsements, or anything presented as a real person’s words or actions when it isn’t.</li>
          <li>Election or civic misinformation, or content designed to mislead people about health, safety or emergencies.</li>
          <li>Material that infringes copyright, trademarks or other rights, including logos, music or footage you don’t have permission to use.</li>
          <li>Spam, scams, phishing or malware.</li>
        </ul>
      </section>
      <section>
        <h2>You also must not</h2>
        <ul>
          <li>Remove, alter or hide watermarks, content credentials or other provenance markings on delivered videos.</li>
          <li>Present AI-generated videos as real footage where that would mislead people.</li>
          <li>Try to get around credits, rate limits or security, probe or overload the service, or access other people’s accounts or data.</li>
          <li>Share, sell or publish your API keys, or let others use your account.</li>
          <li>Use Era’s output to build a competing AI video model, or scrape the service.</li>
        </ul>
      </section>
      <section>
        <h2>What we do</h2>
        <p>
          We may refuse requests, remove content, stop a video part-way, suspend access and report illegal activity. Credits for a refused request are returned unless the request
          clearly broke this policy. To report misuse, email <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
