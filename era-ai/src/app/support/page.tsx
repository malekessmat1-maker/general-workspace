import type { Metadata } from "next";
import { EmailUpdates } from "@/components/forms/EmailUpdates";
import { SupportForm } from "@/components/forms/SupportForm";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getAccount } from "@/lib/account";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Support",
  description: "Questions about a project, credits or your account? Send the Era team a message.",
  alternates: { canonical: "/support" },
};

export default async function SupportPage() {
  const account = await getAccount().catch(() => null);
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <div className="grid gap-12 lg:grid-cols-12">
        <header className="lg:col-span-5">
          <Eyebrow>Support</Eyebrow>
          <h1 className="t-h1 mt-5">Talk to the Era team.</h1>
          <p className="t-lead mt-5">Questions about a project, a delivery, credits or your account — send us a message and a person will reply by email.</p>
          <p className="mt-6 text-sm text-muted">
            Prefer email? Write to{" "}
            <a href={`mailto:${site.contactEmail}`} className="font-mono text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">{site.contactEmail}</a>.
          </p>
          <div className="mt-10 max-w-sm border-t border-line pt-8">
            <p className="t-label text-muted">Stay in the loop</p>
            <EmailUpdates source="Support page" className="mt-3" />
          </div>
        </header>
        <div className="lg:col-span-7">
          <SupportForm defaultEmail={account?.email ?? ""} />
        </div>
      </div>
    </div>
  );
}
