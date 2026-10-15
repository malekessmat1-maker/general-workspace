import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { apiAccess, formatUsd } from "@/content/pricing";

export const metadata: Metadata = { title: "API & connected apps terms", description: "Terms for the Era AI REST API, MCP server, API keys and connected apps.", alternates: { canonical: "/legal/api-terms" } };

export default function ApiTermsPage() {
  return (
    <LegalPage
      current="/legal/api-terms"
      title="API & connected apps terms"
      intro="These add to the Terms of service when you use the Era REST API, the MCP server, API keys, or apps connected with “Sign in with Era” (such as Claude, ChatGPT, Cursor or VS Code)."
    >
      <section>
        <ol>
          <li><strong>Keys act as you.</strong> An API key or a connected app can create videos, read your projects and spend your credits. Keep keys secret and never put them in public code or in browser apps. If you think one has leaked, revoke it in Settings → API & integrations; you’re responsible for use until you do.</li>
          <li><strong>Price and credits.</strong> API access is a one-time {formatUsd(apiAccess.priceCents)} unlock (accounts that bought a Sequence, Feature or Studio pack already have it). Videos and changes made through the API or an app cost the same credits as on the website and appear in your projects.</li>
          <li><strong>Third-party apps.</strong> Apps you connect are run by other companies under their own terms and privacy policies. We’re not responsible for what they do with information they fetch from your account, or for how they describe Era’s results.</li>
          <li><strong>Limits.</strong> Currently 10 new videos a minute and 3 in production at once per account, and requests are rate-limited. We may change limits to protect the service and will tell you if they affect you.</li>
          <li><strong>Download links</strong> we give out expire after one hour. Don’t republish them; download the file instead.</li>
          <li><strong>Changes.</strong> The API and MCP tools may change. We’ll give reasonable notice before removing a documented feature, unless security or the law requires faster changes.</li>
          <li><strong>No resale of access.</strong> You may build products that use Era for your own customers, but you may not resell or share raw access to the API or your account without our written agreement.</li>
          <li><strong>Ending access.</strong> We may suspend keys or connected apps that break these terms or our <Link className="underline" href="/legal/acceptable-use">Acceptable use policy</Link>, or that put the service at risk.</li>
        </ol>
      </section>
    </LegalPage>
  );
}
