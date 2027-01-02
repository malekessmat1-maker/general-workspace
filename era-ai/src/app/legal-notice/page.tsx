import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { business, site, TAX_NOTE } from "@/content/site";

export const metadata: Metadata = {
  title: "Legal notice",
  description: "Who operates Era AI and how to reach us.",
  alternates: { canonical: "/legal-notice" },
};

export default function LegalNoticePage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/legal-notice" title="Legal notice" intro="Who operates Era AI and how to reach us.">
      <section>
        <h2>Operator</h2>
        <p>
          {business.owner ? (
            <>
              {business.owner}
              <br />
              trading as {business.tradingName}, a {business.form}
            </>
          ) : (
            <>
              {business.tradingName}, a {business.form}
            </>
          )}
          <br />
          {business.address ?? (
            <>
              {business.city}, {business.country}. Full postal address on request: {mail}
            </>
          )}
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Email: {mail}
          <br />
          Contact form: <Link className="underline" href="/support">Support</Link>
        </p>
      </section>

      <section>
        <h2>Prices and taxes</h2>
        <p>{TAX_NOTE}</p>
        {business.vatId && <p>Tax registration number: {business.vatId}</p>}
      </section>

      <section>
        <h2>Governing law</h2>
        <p>
          Our <Link className="underline" href="/terms">Terms of service</Link> are governed by the laws of {business.governingLaw}. If you are a consumer, the mandatory consumer
          protections of the country where you live still apply to you.
        </p>
      </section>

      <section>
        <h2>Links</h2>
        <p>
          We are responsible for our own content on this website. We are not responsible for the content of external websites we link to; if we learn that a linked page breaks
          the law, we remove the link.
        </p>
        <p>
          See also the <Link className="underline" href="/privacy">Privacy policy</Link> and <Link className="underline" href="/refunds">Refunds &amp; cancellation</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
