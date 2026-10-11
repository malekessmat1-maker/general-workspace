import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Refunds & credits", description: "How Era AI credits work and when you can get a refund.", alternates: { canonical: "/legal/refunds" } };

export default function RefundsPage() {
  return (
    <LegalPage current="/legal/refunds" title="Refunds & credits" intro="Clear rules for how credits are spent and when money comes back.">
      <section>
        <h2>How credits are spent</h2>
        <p>Credits are deducted for a project based on its finished length and the motion type in your style brief. The style test shows an estimate before you upload.</p>
      </section>
      <section>
        <h2>Unused credits</h2>
        <p>If you haven’t spent any credits from a pack, you can request a full refund of that pack. Email <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> with the email address used at checkout.</p>
      </section>
      <section>
        <h2>Priority</h2>
        <p>Priority is a one-time purchase. If you haven’t submitted a project since buying it, you can request a refund.</p>
      </section>
      <section>
        <h2>If something goes wrong</h2>
        <p>If we can’t deliver a project, the credits it would have used are returned to your balance.</p>
      </section>
    </LegalPage>
  );
}
