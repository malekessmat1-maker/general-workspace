import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Privacy policy", description: "What data Era AI collects, why, and how long we keep it.", alternates: { canonical: "/legal/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage current="/legal/privacy" title="Privacy policy" intro="We collect only what we need to deliver your edits and take payment.">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Contact details</strong> — your email and, optionally, your name, so we can deliver your project.</li>
          <li><strong>Your footage and notes</strong> — the files you upload and the style brief you build.</li>
          <li><strong>Payment details</strong> — handled entirely by Stripe. We receive your email and what you bought, never your card number.</li>
          <li><strong>Technical data</strong> — standard server logs (such as IP address) used for security and rate limiting.</li>
        </ul>
      </section>
      <section>
        <h2>What stays on your device</h2>
        <p>Your theme choice and your style test answers are saved in your browser’s local storage so you can pick up where you left off. They are sent to us only when you submit a project.</p>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>To edit your videos, contact you about your project, record purchases and keep the service secure. We don’t sell your data or use your footage to advertise without your written permission.</p>
      </section>
      <section>
        <h2>Who we share it with</h2>
        <p>Service providers that help us run Era AI — hosting, accounts and database, payment processing (Stripe), file storage, email delivery and AI or rendering providers that process your project — under contracts that limit their use of your data.</p>
      </section>
      <section>
        <h2>Retention and your rights</h2>
        <p>You can ask us to access, correct or delete your data, including uploaded footage, at any time by emailing <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.</p>
      </section>
    </LegalPage>
  );
}
