/**
 * Web3Forms delivers form submissions (support messages, email-update sign-ups, early-access
 * requests) to the Era inbox. Its access key is a public, send-only key: it can't read anything,
 * and Web3Forms expects it in the browser, so submissions go straight from the visitor's browser.
 * Override with NEXT_PUBLIC_WEB3FORMS_KEY to point at a different inbox.
 */
export const WEB3FORMS_ACCESS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY ?? "134ff8a8-4ce8-4d4b-a1de-d374c9a42e50";
const ENDPOINT = "https://api.web3forms.com/submit";

export type FormKind = "newsletter" | "support" | "early-access";

const subjects: Record<FormKind, string> = {
  newsletter: "Era AI · new email-updates sign-up",
  support: "Era AI · support request",
  "early-access": "Era AI · early-access request",
};

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** Sends one submission. Resolves with a friendly error message on failure instead of throwing. */
export async function submitForm(kind: FormKind, fields: Record<string, string>): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: subjects[kind],
        from_name: "Era AI website",
        form: kind,
        // Honeypot: real visitors never fill this in.
        botcheck: fields.botcheck ?? "",
        ...Object.fromEntries(Object.entries(fields).filter(([k]) => k !== "botcheck")),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
    if (res.ok && data.success) return { ok: true };
    return { ok: false, message: data.message || "That didn’t go through. Please try again." };
  } catch {
    return { ok: false, message: "We couldn’t reach the server. Check your connection and try again." };
  }
}
