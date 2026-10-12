import {
  LIVE_ASSOCIATION,
  SANDBOX_ASSOCIATION,
} from "@/lib/applepay/association";

/** Apple Pay domain verification (Apple fetches this when the domain is registered in PayPal). */
export function GET() {
  const body =
    process.env.PAYPAL_ENV === "live" ? LIVE_ASSOCIATION : SANDBOX_ASSOCIATION;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
