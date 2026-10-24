import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { getOrderWithToken, isPaid, isSigned } from "@/lib/server/orders";
import { getESignProvider } from "@/lib/server/esign";
import { demoAgreementsAllowed } from "@/lib/server/esign/demo";
import { buildAgreement } from "@/lib/agreement";

export const runtime = "nodejs";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), token: z.string().min(10) }),
  z.object({
    action: z.literal("demo_sign"),
    token: z.string().min(10),
    signerName: z.string().trim().min(2, "Type your full name").max(120),
    consent: z.literal(true, { message: "Please confirm you agree" }),
  }),
]);

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const input = body.parse(await req.json());
  const order = await getOrderWithToken(id, input.token);
  if (!isPaid(order)) throw new HttpError(409, "The agreement becomes available once payment is confirmed");
  if (isSigned(order)) return NextResponse.json({ status: order.agreement_status });

  const provider = getESignProvider();
  const document = order.agreement_document ?? buildAgreement(order);

  if (input.action === "start") {
    if (provider.id === "demo") throw new HttpError(400, "Use the on-page agreement form");
    const res = await provider.start(order, document);
    await q(
      `update orders set agreement_status = 'sent', agreement_provider = $2, agreement_reference = $3, agreement_document = $4, updated_at = now() where id = $1`,
      [order.id, provider.id, res.reference, document],
    );
    return NextResponse.json({ status: "sent", message: res.message });
  }

  // demo_sign
  if (provider.id !== "demo" || !demoAgreementsAllowed()) throw new HttpError(403, "Demo agreements are disabled");
  await q(
    `update orders set agreement_status = 'demo_signed', agreement_provider = 'demo', agreement_signer_name = $2,
       agreement_signed_at = now(), agreement_document = $3, updated_at = now() where id = $1`,
    [order.id, input.signerName, document],
  );
  return NextResponse.json({ status: "demo_signed", message: "Demo record — not a legally verified electronic signature." });
});
