import type { Metadata } from "next";
import Link from "next/link";
import { BusinessIdentity } from "@/components/legal/Business";
import { LegalPage, LegalTable } from "@/components/legal/LegalPage";
import { site } from "@/content/site";
import { RENDER_RETENTION_HOURS } from "@/lib/render/status";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What personal data Era AI processes, why, on what legal basis, who processes it for us, how long we keep it and your rights under the GDPR.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const mail = <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <LegalPage current="/privacy" title="Privacy policy" intro="What personal data we process when you use Era AI, why we do it, who helps us, and the rights you have.">
      <section>
        <h2>1. Controller</h2>
        <p>The controller of your personal data is: <BusinessIdentity /> This policy follows the EU General Data Protection Regulation (GDPR), which applies when you use Era from the EU, and Egypt’s Personal Data Protection Law (Law No. 151 of 2020).</p>
        <p>We haven’t appointed a data protection officer. Write to {mail} with any privacy question.</p>
      </section>

      <section>
        <h2>2. What we process, why, and on what basis</h2>
        <LegalTable
          head={["Data", "Purpose", "Legal basis (GDPR)"]}
          rows={[
            ["Account: email, optional name, password (stored only as a hash by our sign-in provider)", "Your account and signing in", "Art. 6(1)(b): performing our contract"],
            ["Your content: prompts, chat messages, style choices, uploaded footage and images", "Planning and producing your edits and videos", "Art. 6(1)(b)"],
            ["Messages you type in the editor’s chat, sent to Claude (Anthropic) only if you agreed", "Understanding what you ask for", "Art. 6(1)(a): your consent, which you can take back in Settings"],
            ["Transcripts made from your footage (words with timings, detected language)", "Planning the edit; reused for changes", "Art. 6(1)(b)"],
            ["Plan, credits, jobs and payments (amounts, dates, references; never your card details)", "Billing, credits, refunds; tax and accounting records", "Art. 6(1)(b) and (c): legal obligations"],
            ["Your own Anthropic API key, if you save one (stored encrypted)", "Running your jobs on your key", "Art. 6(1)(b)"],
            ["API keys for our API (stored only as a hash) and connected apps", "Letting your tools use your account", "Art. 6(1)(b)"],
            ["Messages to support and form sign-ups", "Answering you; email updates you asked for", "Art. 6(1)(b); Art. 6(1)(a): consent for email updates"],
            ["While “Help improve Era’s editor” is on in Settings: the edits Era’s own engine drafted for you, the changes you asked for or made by hand in the editor, whether you rendered, downloaded or dropped each edit, your prompts and the transcript (never the video itself)", "Improving Era’s own editing engine", "EU/EEA, UK and Switzerland: Art. 6(1)(a), your consent (off until you turn it on). Elsewhere: on by default; you can turn it off at any time"],
            ["Technical data: IP address, browser, request and security logs", "Running the service safely, preventing abuse, fixing faults", "Art. 6(1)(f): our legitimate interest in a secure service"],
          ]}
        />
        <p>We don’t use advertising or tracking cookies, we don’t sell personal data, and we use your edits to improve Era’s own editing engine only while “Help improve Era’s editor” is on in Settings. It is off in the EU/EEA, the UK and Switzerland until you turn it on, and on by default elsewhere. Your edits and the changes you make may be used to improve Era’s editing models; that covers your prompts, plans, transcripts and hand edits, never your video, and never edits planned by a third-party AI model. To opt out, turn the setting off in Settings: that also deletes what was kept, and deleting a chat, a project or your account deletes what was kept of it. You need to give us the account and content data for us to provide the service.</p>
      </section>

      <section>
        <h2>3. How your footage and prompts are handled</h2>
        <ul>
          <li><strong>Transcription</strong> runs with open-source software (faster-whisper) in an isolated, short-lived environment on our hosting provider, created for your job and shut down when it finishes. Your audio isn’t sent to a transcription service.</li>
          <li><strong>Edit planning</strong> is done by Era’s own editing engine, described below. We don’t send your transcripts or footage to an outside AI company for it, and your messages only if you agreed to that in the editor’s chat (next point). Only if you saved your own Anthropic API key in Settings do your edit requests, with the transcript and, where there are any, stills, go to Anthropic’s Claude models, on your key and under your agreement with Anthropic.</li>
          <li><strong>The editor’s chat and Claude</strong>: where this is offered, the chat asks you once whether Claude, an AI model made by Anthropic, may read the messages you type there. Only if you say yes is each message you type afterwards sent to Anthropic as you wrote it, so that the editor understands it better. Your videos, sound, transcripts, files, name and email are not sent with it, and messages that look like they hold a password, a key or a card number are kept back. Anthropic normally deletes messages after 30 days, keeps them longer where the law or its safety rules require it, and doesn’t train its models on them without permission. You can say no, or take your yes back in Settings at any time; the chat then works without Claude.</li>
          <li>
            <strong>Era’s own editing engine</strong> plans some edits (for example the style library and the cinematic styles). When it does, your footage and any b-roll you add are copied to it. It finds where faces are in the frame and reads facial expressions (such as a smile or surprise) from them, only to keep captions and graphics off faces and to time cuts and effects. It keeps only face positions and expression scores, never a face template, and it doesn’t identify or recognise anyone. These measurements and the engine’s copy of your footage are stored privately for your account, aren’t used to train anything, and are deleted when you ask us to (write to {mail}).
          </li>
          <li>Footage, transcripts and plans are stored privately and are visible only to your account (and to us where needed to support you).</li>
        </ul>
      </section>

      <section>
        <h2>4. Who processes data for us</h2>
        <p>These providers process data on our behalf under data processing agreements, or, for payments, as independent controllers:</p>
        <LegalTable
          head={["Provider", "What they do", "Where"]}
          rows={[
            ["Convex, Inc.", "Database, sign-in and the app’s server functions", "United States"],
            ["Supabase Inc.", "The database of Era’s own editing engine (records of your uploads and edits)", "United States (us-east-1)"],
            ["Anthropic, PBC", "AI models (Claude), for messages you type in the editor’s chat if you agreed to that, and for edits that run on your own saved Anthropic API key", "United States"],
            ["Cloudflare, Inc.", "Hosting the website, and private storage of your uploads, renders and the editing engine’s files (R2)", "Global network; storage in the United States"],
            ["Modal Labs, Inc.", "The isolated environments that transcribe and render your edits, and Era’s own editing engine (which analyses your footage as described in section 3)", "United States"],
            ["Stripe Payments Europe, Ltd.", "Payments, subscriptions, invoices and the billing portal; an independent controller for fraud prevention and its legal duties", "Ireland / United States"],
            ["Kashier", "Card payments and the saved card used for monthly renewals; an independent controller for fraud prevention and its legal duties", "Egypt"],
            ["Google (Gmail)", "Sending account and service emails", "EU / United States"],
            ["Web3Forms", "Delivering support messages and sign-up forms to our inbox", "United States"],
          ]}
        />
        <p>If you connect a third-party app (for example Claude, ChatGPT or Cursor), it receives what you ask it to fetch; its own privacy policy applies. We disclose data to authorities only where the law requires it.</p>
      </section>

      <section>
        <h2>5. Transfers outside the EU</h2>
        <p>
          Several providers are in the United States. Transfers rely on the EU–US Data Privacy Framework where the provider is certified, and otherwise on the EU Standard
          Contractual Clauses (Art. 46(2)(c) GDPR). You can ask us for a copy of the safeguards.
        </p>
      </section>

      <section>
        <h2>6. How long we keep data</h2>
        <ul>
          <li><strong>Account data:</strong> while your account is open; deleted within 30 days after you close it.</li>
          <li><strong>Footage, transcripts, plans and projects:</strong> until you delete them or close your account. The transcription environment keeps nothing after a job.</li>
          <li><strong>Rendered video files:</strong> deleted automatically {RENDER_RETENTION_HOURS} hours after the render finishes (the plan stays, so the same edit can be rendered again).</li>
          <li><strong>Your own API key:</strong> until you remove it or close your account.</li>
          <li><strong>Payment and billing records:</strong> as long as tax and accounting law requires (up to 10 years).</li>
          <li><strong>Server and security logs:</strong> up to 90 days.</li>
          <li><strong>Backups:</strong> copies in our backups are gone after 14 days at the latest.</li>
        </ul>
      </section>

      <section>
        <h2>7. Cookies and local storage</h2>
        <p>We use only what the service needs: a sign-in cookie and a few local-storage entries for your preferences and drafts. Details are on the <Link className="underline" href="/legal/cookies">Cookies & storage</Link> page. These don’t need consent because they’re strictly necessary for the service you asked for.</p>
      </section>

      <section>
        <h2>8. Your rights</h2>
        <p>
          You have the right to access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20), and to withdraw consent at any time
          with effect for the future (Art. 7(3)). <strong>You can object at any time to processing based on our legitimate interests (Art. 21).</strong> Email {mail}; we reply
          within one month. You can delete projects yourself in <Link className="underline" href="/projects">My projects</Link>, and remove API keys, your own Anthropic key and your
          whole account in Settings.
        </p>
        <p>You also have the right to complain to a data protection supervisory authority, in particular the one in your country of residence (in the EU, your national data protection authority). In Egypt, the Personal Data Protection Center under Law No. 151 of 2020 oversees data protection.</p>
      </section>

      <section>
        <h2>9. Security</h2>
        <p>All traffic is encrypted. Storage is private and limited to your account. Our API keys are stored only as hashes, and your own Anthropic key is encrypted. No system is perfectly secure; tell us at {mail} if you find a problem.</p>
      </section>

      <section>
        <h2>10. Changes</h2>
        <p>We’ll update this page when what we do changes, and email you about significant changes.</p>
      </section>
    </LegalPage>
  );
}
