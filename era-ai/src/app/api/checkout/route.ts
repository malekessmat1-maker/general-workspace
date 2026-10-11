import { NextResponse } from "next/server";
import { z } from "zod";
import { creditPacks, findProduct, priority } from "@/content/pricing";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { createCheckoutSession, stripeConfigured } from "@/lib/stripe";
import { site } from "@/content/site";

const bodySchema = z.object({ product: z.string().max(32) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "checkout", 10);
  if (limited) return limited;

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request body.");

  const product = findProduct(parsed.data.product);
  if (!product) return jsonError(400, "Unknown product.");

  if (!stripeConfigured()) {
    return jsonError(503, "Online checkout isn't connected yet. Please email us to buy credits.", {
      code: "payments_unconfigured",
      contact: site.contactEmail,
    });
  }

  const pack = creditPacks.find((p) => p.id === product.id);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  try {
    const session = await createCheckoutSession({
      productId: product.id,
      productName: `Era AI — ${product.name}`,
      description: pack ? `${pack.credits.toLocaleString("en-US")} editing credits` : priority.detail,
      amountCents: product.priceCents,
      credits: pack?.credits ?? 0,
      origin,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[checkout] session creation failed:", (err as Error).message);
    return jsonError(502, "We couldn't start checkout. Please try again in a moment.");
  }
}
