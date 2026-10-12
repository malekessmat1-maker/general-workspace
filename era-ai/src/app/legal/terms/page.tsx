import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Terms of service", description: "The terms for using Era AI: the website, chat, API, MCP server and connected apps.", alternates: { canonical: "/legal/terms" } };

export default function TermsPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/legal/terms" title="Terms of service" intro="The agreement between you and Era AI when you create an account, buy credits or use the website, chat, API or connected apps.">
      <section>
        <p>These terms are an agreement between you and Era AI (“Era”, “we”). By creating an account or using the service you accept them. If you use Era for a company, you accept them for that company.</p>
      </section>

      <section>
        <h2>1. The service</h2>
        <p>Era makes videos for you in two ways:</p>
        <ul>
          <li><strong>Generated videos.</strong> You describe a video, optionally choose colours, a look and a motion style, and it is generated with AI — using Era’s own tools and third-party AI providers working for us.</li>
          <li><strong>Edits of your footage.</strong> You upload footage and our team edits it, adding captions and motion graphics.</li>
        </ul>
        <p>We may change, add or remove features. We’ll give notice of changes that significantly reduce what you’ve paid for.</p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <p>You must be at least 18 and give accurate details. Keep your password and API keys secret: anything done with them counts as done by you. Tell us straight away if you think someone else has access.</p>
      </section>

      <section>
        <h2>3. Credits and payment</h2>
        <p>
          Work is paid for with credits. The credit cost is shown before you confirm. Credits are taken when a video starts and returned automatically if a generated video doesn’t
          finish. A further edit of a finished video makes a new version and costs credits again. Credits have no cash value, can’t be transferred, and are covered by the{" "}
          <Link className="underline" href="/legal/refunds">Refunds & credits</Link> policy. Prices may change; changes don’t affect credits you already hold. With auto-refill, the same
          pack is bought again on your saved card when your balance runs out, until you turn it off.
        </p>
        {paymentProvider() === "lemonsqueezy" && (
          <p>
            Our order process is conducted by our online reseller Lemon Squeezy, which is the merchant of record for all our orders. Lemon Squeezy handles payment, sales tax and
            receipts, and its own terms apply to the payment.
          </p>
        )}
      </section>

      <section>
        <h2>4. Your content</h2>
        <p>
          You keep ownership of what you upload and write (prompts, footage, images, logos, music). You confirm you have the rights to it and that using it with Era doesn’t break any
          law or anyone’s rights. You give us a licence to host, copy, process and transmit it only to provide the service to you, including sending it to the AI providers that make
          your videos.
        </p>
      </section>

      <section>
        <h2>5. AI-generated videos</h2>
        <ul>
          <li><strong>Ownership.</strong> As between you and us, you own the videos made for you, and we assign to you any rights we have in them once they are paid for with credits.</li>
          <li><strong>Limits.</strong> AI output may not be protected by copyright in every country, and similar output may be produced for other people. We don’t promise that output is unique or free of third-party rights.</li>
          <li><strong>Accuracy.</strong> AI can make mistakes, including in facts, text, maps and numbers. Check a video before you rely on it or publish it.</li>
          <li><strong>Labelling.</strong> Label AI-generated videos as such wherever a platform or the law requires.</li>
          <li><strong>Provenance.</strong> Files are delivered exactly as rendered and may contain embedded provenance information, such as content credentials or invisible watermarks. You agree not to remove, alter or hide it.</li>
        </ul>
      </section>

      <section>
        <h2>6. Acceptable use</h2>
        <p>You must follow the <Link className="underline" href="/legal/acceptable-use">Acceptable use policy</Link>. We may refuse, stop or remove any request or content that breaks it, and suspend or close accounts that do.</p>
      </section>

      <section>
        <h2>7. API, MCP and connected apps</h2>
        <p>Using the API, the MCP server or a connected app is also covered by the <Link className="underline" href="/legal/api-terms">API & connected apps terms</Link>. You’re responsible for what apps you connect do with your account, including the credits they spend.</p>
      </section>

      <section>
        <h2>8. Deleting projects and your account</h2>
        <p>
          You can delete finished projects at any time; their files are deleted and can’t be recovered. Projects still being made, or with our team, can’t be deleted until they
          finish. You can close your account by emailing {mail}. Unused credits follow the Refunds & credits policy.
        </p>
      </section>

      <section>
        <h2>9. Availability</h2>
        <p>We work to keep Era running, but we don’t guarantee it will always be available, error-free, or deliver within a set time. Priority puts your work ahead of the standard queue but isn’t a guaranteed delivery time.</p>
      </section>

      <section>
        <h2>10. Liability</h2>
        <p>
          Nothing in these terms limits liability that can’t be limited by law, such as for death or personal injury caused by negligence, or for fraud. Otherwise, the service is
          provided “as is”. We aren’t liable for indirect or consequential loss, lost profits or lost data. Our total liability for any claim is limited to the amount you paid us in
          the 12 months before the claim. If you are a consumer, you keep your statutory rights.
        </p>
      </section>

      <section>
        <h2>11. Indemnity</h2>
        <p>If someone claims against us because of content you supplied or how you used a video, you’ll cover our reasonable costs of that claim, to the extent the law allows.</p>
      </section>

      <section>
        <h2>12. Suspension and ending</h2>
        <p>You can stop using Era at any time. We may suspend or end your access if you seriously or repeatedly break these terms, or if the law requires it. Where it’s fair to do so, we’ll tell you first.</p>
      </section>

      <section>
        <h2>13. Changes to these terms</h2>
        <p>We’ll post updates here and email you about significant changes at least 14 days before they apply. Continuing to use Era after that means you accept them.</p>
      </section>

      <section>
        <h2>14. Law and disputes</h2>
        <p>These terms are governed by the laws of the country where Era AI is based, and disputes go to its courts. If you’re a consumer, you can also use the courts where you live, and you keep the protections of your local law.</p>
      </section>

      <section>
        <h2>15. Contact</h2>
        <p>Era AI · {mail}</p>
      </section>
    </LegalPage>
  );
}
