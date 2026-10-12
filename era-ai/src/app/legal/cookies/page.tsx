import type { Metadata } from "next";
import { LegalPage, LegalTable } from "@/components/legal/LegalPage";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Cookies & local storage", description: "The cookies and browser storage Era AI uses.", alternates: { canonical: "/legal/cookies" } };

export default function CookiesPage() {
  return (
    <LegalPage current="/legal/cookies" title="Cookies & local storage" intro="Era uses only what it needs to work. There are no advertising or cross-site tracking cookies.">
      <section>
        <LegalTable
          head={["Name / key", "Type", "Purpose", "How long"]}
          rows={[
            ["Supabase auth cookies (sb-…)", "Cookie, strictly necessary", "Keeps you signed in", "Until you sign out or the session expires"],
            ["Theme", "Local storage", "Remembers light or dark mode", "Until you clear it"],
            ["era.brief.v1 and the style-test draft", "Local storage", "Your style test answers", "Until you clear it"],
            ["era.composer.draft.v1", "Local storage", "Keeps a prompt across sign-up", "Until used"],
            ["era.chat.pending.v1", "Local storage", "Hands a prompt to the chat", "Up to 1 hour"],
            ["era.chat.skipCustomise", "Local storage", "Remembers “don’t ask me again” for customising", "Until you clear it"],
          ]}
        />
        <p>Local storage stays on your device and is only sent to us when you submit something. When you pay, {paymentProvider() === "lemonsqueezy" ? "Lemon Squeezy and its payment partners set their" : "PayPal sets its"} own cookies for payment security and fraud prevention.</p>
      </section>
    </LegalPage>
  );
}
