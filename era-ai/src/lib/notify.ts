import "server-only";

/**
 * Sends an internal notification email through Resend's HTTP API when
 * RESEND_API_KEY and OPS_EMAIL are configured. Without them the event is only
 * logged (no customer data in logs beyond the reference).
 */
export async function notifyOps(subject: string, text: string, ref: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.OPS_EMAIL || "eraaistudios1@gmail.com";
  const from = process.env.EMAIL_FROM ?? "Era AI <notifications@era-ai.com>";
  if (!key || !to) {
    console.info(`[notify] ${subject} (${ref}) — email not configured`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!res.ok) console.error(`[notify] Resend responded ${res.status} for ${ref}`);
  } catch (err) {
    console.error(`[notify] failed for ${ref}:`, (err as Error).message);
  }
}
