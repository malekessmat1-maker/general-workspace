import type { Metadata } from "next";
import Link from "next/link";
import { BusinessIdentity } from "@/components/legal/Business";
import { LegalPage } from "@/components/legal/LegalPage";
import { formatUsd } from "@/content/pricing";
import { plans } from "@/content/plans";
import { CREDIT_TENTHS, DAILY_EXPORT_LIMITS, FREE_REVISIONS_PER_EXPORT, NO_PLAN_EXPORT_LIMIT, formatCredits } from "@/lib/claude/credits";
import { business, site, TAX_NOTE } from "@/content/site";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using Era AI: plans and credits in US dollars, cancelling any time, the first-export money-back guarantee, your content and our liability.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/terms" title="Terms of service" intro="The agreement between you and Era AI when you create an account, choose a plan or use the website, chat, API, MCP server or connected apps.">
      <section>
        <h2>1. Who we are</h2>
        <p><BusinessIdentity /></p>
        <p>These terms apply to everyone who uses Era (“you”). By creating an account or using the service you accept them. If you use Era for a company, you accept them on its behalf. The contract language is English.</p>
      </section>

      <section>
        <h2>2. The service</h2>
        <ul>
          <li><strong>VIVI edit plans.</strong> In the chat, the API or a connected app, you describe an edit and VIVI (built on Anthropic’s Claude models) plans it: cuts, captions and motion, with exact times. Turning a plan into a rendered video is coming soon; until then you receive the plan.</li>
          <li><strong>Transcripts.</strong> When you attach footage, its audio is transcribed with open-source speech recognition (faster-whisper) in an isolated environment that runs on our hosting provider’s servers. The transcript is stored with the job and used to plan the edit.</li>
          <li><strong>Studio projects.</strong> Videos you request in Create are produced by Era and delivered to My projects.</li>
        </ul>
        <p>We may improve, change or remove features. We’ll give notice before a change that significantly reduces what your current plan includes.</p>
      </section>

      <section>
        <h2>3. Your account</h2>
        <p>You must be at least 18 and give accurate details. Keep your password, API keys and any API key you save with us secret: anything done with them counts as done by you. Tell us straight away at {mail} if you think someone else has access.</p>
      </section>

      <section>
        <h2>4. Plans, prices and payment</h2>
        <ul>
          <li>Plans are monthly subscriptions, priced in US dollars: {plans.map((p) => `${p.name} ${formatUsd(p.priceCents ?? 0)}`).join(", ")}. {TAX_NOTE}</li>
          <li>You pay each month in advance. Each paid month adds that plan’s credits ({plans.map((p) => `${p.name} ${p.credits}`).join(", ")}). Unused plan credits expire when the next month is paid; they don’t roll over.</li>
          <li>The plan renews automatically each month until you cancel. If a renewal payment fails, nothing new is added until it succeeds.</li>
          <li>Upgrading takes effect once the upgrade is paid and adds the difference in credits. Downgrades aren’t offered in the app; email us.</li>
          <li>One-time add-ons (such as Priority) are paid once and kept for the life of your account.</li>
          <li>Prices can change. A price change applies from your next renewal after we’ve told you at least 30 days in advance, and you can cancel before it applies.</li>
        </ul>
      </section>

      <section>
        <h2>5. Credits</h2>
        <ul>
          <li>Credits are the only limit on a plan. An export costs {formatCredits(CREDIT_TENTHS.export)} credit ({formatCredits(CREDIT_TENTHS.opusExport)} for hybrid and full motion longer than 30 seconds). The first {FREE_REVISIONS_PER_EXPORT} changes to an export are free, then {formatCredits(CREDIT_TENTHS.revision)} each. A reference-video analysis costs {formatCredits(CREDIT_TENTHS.analysis)}. The cost is shown before you confirm.</li>
          <li>Credits are taken when a job starts and returned automatically if it fails.</li>
          <li>To keep the service fair, each plan has a daily export limit ({plans.map((p) => `${p.name} ${DAILY_EXPORT_LIMITS[p.id]}`).join(", ")}; {NO_PLAN_EXPORT_LIMIT} without a plan).</li>
          <li>Credits have no cash value, can’t be transferred or sold, and end when your account closes.</li>
        </ul>
      </section>

      <section>
        <h2>6. Your own API key (Sequence and above)</h2>
        <p>On Sequence, Feature and Studio you can save your own Anthropic API key. Jobs then run on your key and cost no Era credits; Anthropic bills you for them under its own terms. We store the key encrypted, use it only for your jobs, and delete it when you remove it.</p>
      </section>

      <section>
        <h2>7. Cancelling</h2>
        <p>
          You can cancel any time in Settings or by emailing {mail}. Your plan then won’t renew and you won’t be charged again. It stays active, with its credits, until the end of the
          month you’ve paid for. The <Link className="underline" href="/refunds">Refunds & cancellation</Link> page explains the first-export money-back guarantee and your statutory
          right of withdrawal.
        </p>
      </section>

      <section>
        <h2>8. Your content</h2>
        <p>
          You keep ownership of what you upload and write: prompts, footage, images, logos and music. You confirm you have the rights to it and that using it with Era doesn’t break any
          law or anyone’s rights. You give us a licence to host, copy, process and transmit it only to provide the service to you, including sending prompts and transcripts to the AI
          providers that plan your edits.
        </p>
        <p>
          Improving Era’s editor: while “Help improve Era’s editor” is on in Settings, your edits and the changes you make (prompts, plans, transcripts and hand edits, never
          your video) may be used to improve Era’s own editing models. It is on by default, except in the EU/EEA, the UK and Switzerland, where it stays off until you turn it on.
          You can opt out at any time by turning it off in Settings, which also deletes what was kept; deleting a chat, a project or your account deletes what was kept of it. See the Privacy Policy.
        </p>
      </section>

      <section>
        <h2>9. AI output</h2>
        <ul>
          <li><strong>Ownership.</strong> As between you and us, you own the plans, transcripts and videos made for you.</li>
          <li><strong>Limits.</strong> AI output may not be protected by copyright in every country, and similar output may be produced for others.</li>
          <li><strong>Accuracy.</strong> AI and speech recognition make mistakes, including in names, numbers and words. Check the result before you rely on it or publish it.</li>
          <li><strong>Labelling.</strong> Label AI-generated content wherever a platform or the law requires.</li>
        </ul>
      </section>

      <section>
        <h2>10. Acceptable use, API and connected apps</h2>
        <p>
          You must follow the <Link className="underline" href="/legal/acceptable-use">Acceptable use policy</Link>. Using the API, the MCP server or a connected app is also covered by
          the <Link className="underline" href="/legal/api-terms">API terms</Link>. We may refuse or stop any request that breaks them, and suspend or close accounts that seriously or
          repeatedly do.
        </p>
      </section>

      <section>
        <h2>11. Availability</h2>
        <p>We work to keep Era running, but we can’t guarantee it is always available or error-free, or that a job finishes within a set time. At times of high demand, new jobs may be paused or queued.</p>
      </section>

      <section>
        <h2>12. Liability</h2>
        <p>
          We are liable without limitation for intent and gross negligence, for injury to life, body or health, under any mandatory product liability law, and where we have given a
          guarantee. For slight negligence we are liable only for breach of an essential contractual obligation (one that makes the contract possible and that you may rely on),
          and then only for the typical damage that was foreseeable when the contract was made. Otherwise our liability for slight negligence is excluded. The same applies to the
          people who work for us. Keep copies of your own files: we aren’t liable for lost data that a reasonable backup would have prevented.
        </p>
      </section>

      <section>
        <h2>13. Ending the contract</h2>
        <p>You can close your account at any time by emailing {mail}. We may end the contract with 30 days’ notice, or straight away for good cause (for example a serious breach of these terms). If we end it without your fault, we refund the unused part of the month you paid for.</p>
      </section>

      <section>
        <h2>14. Changes to these terms</h2>
        <p>We’ll email you about changes at least 30 days before they apply. If you object before then, the old terms continue until you or we cancel. If you don’t object, the new terms apply; we’ll point this out in the email.</p>
      </section>

      <section>
        <h2>15. Law and disputes</h2>
        <p>
          These terms are governed by the laws of {business.governingLaw}, excluding the UN Convention on Contracts for the International Sale of Goods. If you are a consumer,
          you keep the protection of the mandatory consumer law of the country where you live, and you may bring a claim in the courts there. If you are a business, the
          courts of {business.city}, {business.country} have jurisdiction. If something goes wrong, write to {mail} first; most problems are sorted out quickly.
        </p>
      </section>
    </LegalPage>
  );
}
