import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { ESignProvider } from "./types";
import { HttpError } from "../http";

// Dropbox Sign (formerly HelloSign). Uses signature_request/send so the signer
// receives a signing email — no client-side embed library is required.
// Swap to create_embedded + hellosign-embedded if you want in-page signing.

const API = "https://api.hellosign.com/v3";

export const dropboxSignConfigured = () => Boolean(process.env.DROPBOX_SIGN_API_KEY && process.env.DROPBOX_SIGN_CLIENT_ID);

export function createDropboxSignProvider(): ESignProvider {
  const key = process.env.DROPBOX_SIGN_API_KEY!;
  const clientId = process.env.DROPBOX_SIGN_CLIENT_ID!;
  return {
    id: "dropbox_sign",
    verified: true,
    async start(order, document) {
      const form = new FormData();
      form.set("client_id", clientId);
      form.set("title", `POWER Service Agreement — ${order.id}`);
      form.set("subject", "Your POWER service agreement");
      form.set("message", "Please review and sign your POWER service agreement to unlock your project workspace.");
      form.set("signers[0][email_address]", order.email);
      form.set("signers[0][name]", order.name);
      form.set("metadata[order_id]", order.id);
      form.set("test_mode", process.env.DROPBOX_SIGN_TEST_MODE === "false" ? "0" : "1");
      form.set("files[0]", new Blob([document], { type: "text/plain" }), `power-agreement-${order.id}.txt`);
      const res = await fetch(`${API}/signature_request/send`, {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as { signature_request?: { signature_request_id?: string }; error?: { error_msg?: string } };
      if (!res.ok || !data.signature_request?.signature_request_id) {
        console.error("Dropbox Sign error", res.status, data.error);
        throw new HttpError(502, "We couldn't start the signing request. Please try again shortly.");
      }
      return {
        kind: "sent",
        reference: data.signature_request.signature_request_id,
        message: `We've emailed a signing link to ${order.email}. This page updates once the signature is confirmed.`,
      };
    },
  };
}

/** Verifies a Dropbox Sign callback: event_hash = HMAC-SHA256(apiKey, event_time + event_type). */
export function verifyDropboxSignEvent(event: { event_time?: string; event_type?: string; event_hash?: string }) {
  const key = process.env.DROPBOX_SIGN_API_KEY;
  if (!key) throw new HttpError(503, "Dropbox Sign is not configured");
  const expected = createHmac("sha256", key).update(`${event.event_time ?? ""}${event.event_type ?? ""}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(event.event_hash ?? "");
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(400, "Invalid event hash");
}
