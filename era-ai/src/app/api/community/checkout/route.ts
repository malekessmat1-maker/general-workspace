import { NextResponse } from "next/server";
import { z } from "zod";
import { site } from "@/content/site";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const throttle = limit(req, "community-checkout", 12);
  if (throttle) return throttle;
  const user = await currentUser();
  if (!user) return jsonError(401, "Sign in to purchase a template.");
  const parsed = z.object({ templateId: z.uuid() }).safeParse(await readJson(req, 1024).catch(() => null));
  if (!parsed.success) return jsonError(400, "Invalid template.");
  const db = await supabaseServer();
  const { data: t } = await db.from("community_templates").select("id,title,creator_id,price_cents,published").eq("id", parsed.data.templateId).single();
  if (!t || !t.published || t.price_cents === 0) return jsonError(404, "No paid template found.");
  if (t.creator_id === user.id) return jsonError(400, "You already own this template.");
  const { data: owned } = await db.from("community_sales").select("id").eq("template_id", t.id).eq("buyer_id", user.id).eq("status", "paid").maybeSingle();
  if (owned) return NextResponse.json({ alreadyOwned: true });
  if (!process.env.STRIPE_SECRET_KEY) return jsonError(503, "Paid template checkout isn't connected yet. Free templates can still be used.", { code: "payments_unavailable" });
  // The source of price and seller is the database, never client input.
  const form = new URLSearchParams({
    mode: "payment", "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(t.price_cents),
    "line_items[0][price_data][product_data][name]": t.title,
    client_reference_id: user.id,
    customer_email: user.email ?? "",
    "metadata[kind]": "community_template",
    "metadata[template_id]": t.id,
    "metadata[buyer_id]": user.id,
    "metadata[agreed_cents]": String(t.price_cents),
    success_url: site.url + "/community/" + t.id + "?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: site.url + "/community/" + t.id + "?checkout=cancelled",
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" },
    body: form, cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return jsonError(503, "Checkout couldn't start. Please try again later.");
  const session = await res.json() as { url?: string };
  if (!session.url || !session.url.startsWith("https://checkout.stripe.com/")) return jsonError(503, "Invalid checkout link.");
  return NextResponse.json({ url: session.url });
}
