import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";
import { REVISION_CREDITS } from "@/lib/credits";

export const metadata: Metadata = { title: "Refunds & credits", description: "How Era AI credits work and when you can get a refund.", alternates: { canonical: "/legal/refunds" } };

export default function RefundsPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/legal/refunds" title="Refunds & credits" intro="Clear rules for how credits are spent and when they or your money come back.">
      <section>
        <ul>
          <li><strong>How credits are spent.</strong> Each video’s cost is shown before you confirm. Generated videos are priced by length; footage edits by footage length and motion type. A requested change to a finished video makes a new version and costs {REVISION_CREDITS} credits.</li>
          <li><strong>If a video doesn’t finish.</strong> Credits for a generated video that fails or is cancelled are returned to your balance automatically. If our team can’t deliver an edit, its credits are returned too.</li>
          <li><strong>If you’re not happy with a result,</strong> ask for changes in the chat. For a clear technical fault (for example a corrupt file), email {mail} within 14 days and we’ll fix it or return the credits.</li>
          <li><strong>Unused packs.</strong> If you haven’t spent any credits from a pack, you can ask for a full refund of that pack within 14 days of buying it. Email {mail} from the address used at checkout.</li>
          <li><strong>Auto-refill</strong> can be turned off at any time. A refill you didn’t use can be refunded under the rule above.</li>
          <li><strong>Priority and API access</strong> are one-time purchases. They can be refunded within 14 days if you haven’t used them yet (no project submitted since buying Priority; no key created or app connected since buying API access).</li>
          <li><strong>Deleted projects</strong> don’t return credits already used.</li>
          <li>Credits have no cash value, don’t expire while your account is open, and can’t be transferred.</li>
          <li>Nothing here affects your statutory rights as a consumer.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
