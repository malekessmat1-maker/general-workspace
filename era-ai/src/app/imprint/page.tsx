import type { Metadata } from "next";
import Link from "next/link";
import { VAT_NOTE } from "@/components/legal/Business";
import { LegalPage } from "@/components/legal/LegalPage";
import { business, legalPlaceholder, site } from "@/content/site";

export const metadata: Metadata = {
  title: "Imprint (Impressum)",
  description: "Who runs Era AI: the provider information required by §5 DDG.",
  alternates: { canonical: "/imprint" },
};

export default function ImprintPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/imprint" title="Imprint (Impressum)" intro="Provider information under §5 of the German Digital Services Act (Digitale-Dienste-Gesetz, DDG).">
      <section>
        <h2>Provider (Anbieter)</h2>
        <p>
          {business.owner ?? legalPlaceholder.owner}
          <br />
          trading as {business.tradingName}, a {business.form}
          <br />
          {business.address ?? legalPlaceholder.address}
          <br />
          {business.country}
        </p>
      </section>

      <section>
        <h2>Contact (Kontakt)</h2>
        <p>
          Email: {mail}
          <br />
          Contact form: <Link className="underline" href="/support">Support</Link>
        </p>
      </section>

      <section>
        <h2>VAT (Umsatzsteuer)</h2>
        {business.smallBusinessVat && <p>{VAT_NOTE} (Gemäß §19 UStG wird keine Umsatzsteuer berechnet.)</p>}
        {business.vatId && <p>VAT ID under §27a UStG: {business.vatId}</p>}
        {!business.smallBusinessVat && !business.vatId && <p>Prices include any VAT that applies.</p>}
      </section>

      <section>
        <h2>Consumer dispute resolution (Verbraucherstreitbeilegung)</h2>
        <p>
          We are not obliged and not willing to take part in dispute resolution proceedings before a consumer arbitration board (§36 VSBG). If something goes wrong, write to {mail}
          and we will sort it out with you directly.
        </p>
      </section>

      <section>
        <h2>Links</h2>
        <p>
          We are responsible for our own content on this website under general law. We are not responsible for the content of external websites we link to; if we learn that a linked
          page breaks the law, we remove the link.
        </p>
        <p>
          See also the <Link className="underline" href="/terms">Terms of service</Link>, <Link className="underline" href="/privacy">Privacy policy</Link> and{" "}
          <Link className="underline" href="/refunds">Refunds &amp; cancellation</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
