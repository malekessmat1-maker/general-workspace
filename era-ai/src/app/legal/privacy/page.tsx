import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalTable } from "@/components/legal/LegalPage";
import { site } from "@/content/site";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Privacy policy", description: "What data Era AI collects, why, who processes it, how long we keep it and your rights.", alternates: { canonical: "/legal/privacy" } };

export default function PrivacyPage() {
  const ls = paymentProvider() === "lemonsqueezy";
  const payer = ls ? "Lemon Squeezy (our reseller and merchant of record) and its payment partners" : "PayPal";
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/legal/privacy" title="Privacy policy" intro="What personal data we collect when you use Era AI, why we use it, who we share it with and the choices you have.">
      <section>
        <p>Era AI (“Era”, “we”) runs this website, our chat, our API and our MCP server. Questions about privacy: {mail}.</p>
      </section>

      <section>
        <h2>1. What we collect</h2>
        <LegalTable
          head={["Data", "Examples", "Where it comes from"]}
          rows={[
            ["Account details", "Email address, optional name, password (stored hashed by our authentication provider)", "You, when you sign up"],
            ["Your content", "Prompts, chat messages, change requests, style choices (colours, look, motion style), uploaded footage and reference images", "You"],
            ["Generated videos", "Every version of the videos made for you, and their status", "Created for you"],
            ["Credits and purchases", `Credit balance and history, what you bought, amounts. Payments are handled by ${payer}; we never see your card or PayPal account details`, ls ? "You and Lemon Squeezy" : "You and PayPal"],
            ["API keys and connected apps", "Each key’s name and first characters (the key itself is stored only as a one-way hash), when it was last used, which apps you connected", "You"],
            ["Technical data", "IP address, browser type, request logs, security events", "Your device"],
          ]}
        />
        <p>We don’t use advertising trackers and we don’t sell personal data.</p>
      </section>

      <section>
        <h2>2. Why we use it</h2>
        <ul>
          <li><strong>To provide the service</strong> you asked for: making and editing videos, keeping your projects and versions, delivering files, running the chat, API and connected apps.</li>
          <li><strong>To take payment and keep records</strong> of credits and purchases, including for tax and accounting.</li>
          <li><strong>To keep the service safe</strong>: rate limits, fraud and abuse prevention, and fixing problems.</li>
          <li><strong>To contact you</strong> about your account, your projects and important changes. Marketing emails only with your consent; you can unsubscribe at any time.</li>
        </ul>
        <p>We don’t use your prompts, uploads or videos to train AI models.</p>
      </section>

      <section>
        <h2>3. How AI is used</h2>
        <p>
          When you ask for a video, your prompt, chosen options and any reference images are sent to the AI service provider that produces it for us. Reference images are shared
          through short-lived private links. Finished files are copied back into our own storage. The provider processes this content to create your video under its agreement with
          us. Videos may contain embedded provenance information (such as content credentials or invisible watermarks) showing they were made with AI.
        </p>
      </section>

      <section>
        <h2>4. Who we share it with</h2>
        <p>We share personal data only with service providers that help us run Era, under contracts that limit how they use it:</p>
        <LegalTable
          head={["Provider type", "What they do", "Provider"]}
          rows={[
            ["Hosting and file storage", "Runs the website and stores uploads and videos", "Vercel (United States)"],
            ["Accounts and database", "Sign-in, account and project records", "Supabase (United States)"],
            ["Payments", ls ? "Checkout, payment processing, sales tax and receipts, as merchant of record" : "Checkout and payment processing", ls ? "Lemon Squeezy (United States)" : "PayPal"],
            ["Email", "Account and project emails", "Our email delivery provider"],
            ["AI video generation", "Makes and edits generated videos", "A third-party AI video generation provider"],
          ]}
        />
        <p>We may also disclose data if the law requires it, to protect people’s safety or our rights, or as part of a sale or reorganisation of the business (with notice to you).</p>
        <p>
          If you connect a third-party app (for example Claude, ChatGPT or Cursor) to your Era account, that app receives what you ask it to fetch, such as video status and download
          links. Its own privacy policy applies to what it does with that data.
        </p>
      </section>

      <section>
        <h2>5. International transfers</h2>
        <p>Our providers store and process data in the United States and other countries. Where the law requires it, transfers are covered by safeguards such as the EU Standard Contractual Clauses.</p>
      </section>

      <section>
        <h2>6. How long we keep it</h2>
        <ul>
          <li>Account data: while your account is open, then deleted within 30 days of closing it, except records we must keep by law.</li>
          <li>Projects, uploads and videos: until you delete them. When you delete a project, its stored files are deleted straight away and the project is removed from your account.</li>
          <li>Purchase and credit records: as long as tax and accounting law requires.</li>
          <li>Server and security logs: up to 90 days.</li>
        </ul>
      </section>

      <section>
        <h2>7. Your rights</h2>
        <p>
          Depending on where you live, you can ask to access, correct, delete or export your data, object to or restrict some uses, and withdraw consent. You can delete projects
          yourself in <Link className="underline" href="/projects">My projects</Link> and revoke API keys or connected apps in Settings. For anything else, email {mail}. We’ll reply
          within the time the law sets (usually one month). You can also complain to your local data-protection authority.
        </p>
        <p>California residents: we don’t sell or share personal information for cross-context behavioural advertising, and we don’t use sensitive personal information to infer characteristics about you.</p>
      </section>

      <section>
        <h2>8. Security</h2>
        <p>All traffic is encrypted. Storage is private, access is limited to your account, and API keys are stored only as hashes. No system is perfectly secure; tell us at {mail} if you find a problem.</p>
      </section>

      <section>
        <h2>9. Children</h2>
        <p>Era isn’t for anyone under 18. We don’t knowingly collect data from children.</p>
      </section>

      <section>
        <h2>10. Cookies and local storage</h2>
        <p>We only use what the site needs to work. See <Link className="underline" href="/legal/cookies">Cookies & storage</Link>.</p>
      </section>

      <section>
        <h2>11. Changes</h2>
        <p>We’ll post changes here, update the date above, and email you about significant ones.</p>
      </section>
    </LegalPage>
  );
}
