import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Terms of service", description: "The terms for using Era AI’s editing and motion graphics services.", alternates: { canonical: "/legal/terms" } };

export default function TermsPage() {
  return (
    <LegalPage current="/legal/terms" title="Terms of service" intro="The agreement between you and Era AI when you buy credits, upload footage or use this website.">
      <section>
        <h2>1. The service</h2>
        <p>Era AI edits video footage you supply and adds captions and motion graphics according to the style brief you choose. Work is paid for with credits bought on this website.</p>
        <p>Videos generated from a prompt, and some edits, are made with generative AI — using our own tools and third-party AI service providers that process your request on our behalf. They are marked as AI-generated in your account. Finished files are delivered exactly as rendered and may contain embedded provenance information (such as content credentials or invisible watermarks); you agree not to remove, alter or hide it. If a generated video doesn’t finish, the credits for it are returned to your account.</p>
      </section>
      <section>
        <h2>2. Your footage and rights</h2>
        <ul>
          <li>You keep ownership of everything you upload.</li>
          <li>You confirm you have the rights to the footage, music, logos and other material you send us, and that it does not break any law.</li>
          <li>You give us permission to store, copy and edit the material only to deliver your project.</li>
          <li>Once delivered and paid for with credits, you own the finished edit and may use it commercially.</li>
          <li>For AI-generated videos you receive all the rights in the output that we can give you. AI output may not be protected by copyright in every country, and similar output can be produced for other people. Label it as AI-generated wherever a platform or the law requires.</li>
        </ul>
      </section>
      <section>
        <h2>3. Credits</h2>
        <p>Credits are bought in packs, either once or with auto-refill. With auto-refill, the same pack is bought again on your saved card when your balance reaches zero; nothing is charged while you still have credits, and you can ask us to turn it off at any time. Credits are spent on projects; credit use depends on the output you choose, its length and the motion type. Credits have no cash value and cannot be transferred to another person. See <Link className="underline" href="/legal/refunds">Refunds &amp; credits</Link>.</p>
      </section>
      <section>
        <h2>4. Priority</h2>
        <p>Priority is a one-time purchase that places your jobs ahead of the standard queue for processing, rendering and export. It reduces waiting time but does not guarantee a specific delivery time.</p>
      </section>
      <section>
        <h2>5. Content we won’t work on</h2>
        <p>We may decline footage that is unlawful, infringes someone else’s rights, or depicts hateful, sexual or violent content. If we decline a project, unused credits stay on your account.</p>
      </section>
      <section>
        <h2>6. Liability</h2>
        <p>We take care with every project but provide the service “as is”. To the extent the law allows, our total liability for any claim is limited to the amount you paid for the credits used on the project concerned.</p>
      </section>
      <section>
        <h2>7. Contact</h2>
        <p>Questions about these terms: <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.</p>
      </section>
    </LegalPage>
  );
}
