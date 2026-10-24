import { type NextRequest } from "next/server";
import { q } from "@/lib/server/db";
import { verifyDropboxSignEvent } from "@/lib/server/esign/dropboxsign";

export const runtime = "nodejs";

// Dropbox Sign posts multipart form data with a `json` field and expects the
// literal body "Hello API Event Received" in response.
const ACK = () => new Response("Hello API Event Received", { status: 200, headers: { "content-type": "text/plain" } });

export async function POST(req: NextRequest) {
  try {
    let raw: string | null = null;
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("application/json")) raw = await req.text();
    else raw = String((await req.formData()).get("json") ?? "");
    const payload = JSON.parse(raw || "{}") as {
      event?: { event_time?: string; event_type?: string; event_hash?: string };
      signature_request?: { signature_request_id?: string };
    };
    const event = payload.event ?? {};
    verifyDropboxSignEvent(event);
    const ref = payload.signature_request?.signature_request_id;
    if (ref) {
      if (event.event_type === "signature_request_all_signed") {
        await q(
          `update orders set agreement_status = 'signed', agreement_signed_at = now(), agreement_signer_name = coalesce(agreement_signer_name, name), updated_at = now()
           where agreement_reference = $1 and agreement_provider = 'dropbox_sign'`,
          [ref],
        );
      } else if (event.event_type === "signature_request_declined") {
        await q(`update orders set agreement_status = 'declined', updated_at = now() where agreement_reference = $1 and agreement_status <> 'signed'`, [ref]);
      }
    }
    return ACK();
  } catch (e) {
    console.error("Dropbox Sign webhook rejected", e);
    return new Response("Invalid event", { status: 400 });
  }
}
