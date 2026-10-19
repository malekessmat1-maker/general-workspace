import type { Metadata } from "next";
import Link from "next/link";
import { BusinessIdentity } from "@/components/legal/Business";
import { LegalPage } from "@/components/legal/LegalPage";
import { business, site } from "@/content/site";

export const metadata: Metadata = {
  title: "Refunds & cancellation",
  description: "Cancel your Era AI plan any time. Not happy with your first export? Get your first payment back. Plus your 14-day right of withdrawal.",
  alternates: { canonical: "/refunds" },
};

/** Days after the first plan payment in which the first-export guarantee can be claimed. */
const GUARANTEE_DAYS = 14;

export default function RefundsPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  const postal = [business.owner, business.tradingName, business.address].filter(Boolean).join(", ");
  return (
    <LegalPage current="/refunds" title="Refunds & cancellation" intro="Cancel any time. If your first export isn’t right for you, you get your first payment back.">
      <section>
        <h2>1. Cancel any time</h2>
        <p>
          You can cancel your plan whenever you like, in Settings or by emailing {mail}. Cancelling stops the next renewal: you won’t be charged again. Your plan and its credits stay
          active until the end of the month you’ve already paid for. There’s no cancellation fee and no minimum term.
        </p>
      </section>

      <section>
        <h2>2. Money back on your first export</h2>
        <p>
          If you’re not happy with your first export, email {mail} within {GUARANTEE_DAYS} days of your first plan payment. We refund that first payment in full, to the payment method
          you used, within 14 days. No questions asked, and you don’t have to say why.
        </p>
        <ul>
          <li>It covers the first payment of your first plan, once per customer.</li>
          <li>When we refund it, the plan ends and the credits it added are removed.</li>
          <li>It applies whether you used one credit or all of them.</li>
        </ul>
      </section>

      <section>
        <h2>3. Other refunds</h2>
        <ul>
          <li><strong>Failed jobs.</strong> If a job fails, its credits are returned to your balance automatically.</li>
          <li><strong>Renewals.</strong> Apart from the guarantee above and your statutory rights, monthly payments aren’t refunded, including for unused credits. Cancel before your renewal date to avoid the next charge.</li>
          <li><strong>Our mistakes.</strong> If you were charged twice or charged wrongly, we refund the extra in full. Email {mail}.</li>
          <li><strong>Your own API key.</strong> Jobs run on your own Anthropic key are billed by Anthropic, not by us, so we can’t refund them.</li>
        </ul>
      </section>

      <section>
        <h2>4. Your right of withdrawal (consumers in the EU)</h2>
        <p>If you are a consumer, you have the following statutory right. The money-back guarantee above is in addition to it and doesn’t limit it.</p>
        <h3>Right of withdrawal</h3>
        <p>
          You have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal period expires 14 days after the day the contract was concluded.
          To exercise the right of withdrawal, you must inform us ({postal ? `${postal}, ` : ""}{site.contactEmail}) of your decision to withdraw from this contract by an unequivocal
          statement (for example an email). You may use the model withdrawal form below, but you don’t have to. To meet the withdrawal deadline, it is sufficient to send your
          communication about exercising the right of withdrawal before the withdrawal period has expired.
        </p>
        <h3>Effects of withdrawal</h3>
        <p>
          If you withdraw from this contract, we will reimburse all payments received from you without undue delay and at the latest within 14 days from the day we are informed of
          your decision to withdraw. We will use the same means of payment you used for the original transaction, unless expressly agreed otherwise; you will not be charged any fees
          for the reimbursement. If you asked for the service to begin during the withdrawal period, you pay us an amount proportionate to what was provided until you told us of
          your withdrawal, compared with the full coverage of the contract.
        </p>
        <h3>Early expiry</h3>
        <p>
          The right of withdrawal expires for a contract for services once the service has been fully provided, if you expressly agreed that we start before the end of the
          withdrawal period and acknowledged that you lose your right of withdrawal once the contract has been fully performed.
        </p>
        <h3>Model withdrawal form</h3>
        <p>(Complete and return this form only if you wish to withdraw from the contract.)</p>
        <div className="frame bg-surface p-4 text-sm">
          <p>To: {postal || business.tradingName}, {site.contactEmail}</p>
          <p className="mt-2">I/We (*) hereby give notice that I/we (*) withdraw from my/our (*) contract for the provision of the following service:</p>
          <p className="mt-2">Ordered on (*) / received on (*):</p>
          <p>Name of consumer(s):</p>
          <p>Address of consumer(s):</p>
          <p>Signature of consumer(s) (only if this form is notified on paper):</p>
          <p>Date:</p>
          <p className="mt-2 text-muted">(*) Delete as appropriate.</p>
        </div>
      </section>

      <section>
        <h2>5. Contact</h2>
        <p><BusinessIdentity /> See also the <Link className="underline" href="/terms">Terms of service</Link>.</p>
      </section>
    </LegalPage>
  );
}
