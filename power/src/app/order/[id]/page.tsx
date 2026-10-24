import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findOrderWithToken, isPaid } from "@/lib/server/orders";
import { one } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { getESignProvider } from "@/lib/server/esign";
import { demoAgreementsAllowed } from "@/lib/server/esign/demo";
import { buildAgreement } from "@/lib/agreement";
import { getPackage } from "@/lib/catalog";
import { OrderStatus } from "@/components/order/OrderStatus";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderStatusPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  const order = await findOrderWithToken(id, t);
  if (!order) notFound();

  const pkg = getPackage(order.package_id);
  const esign = getESignProvider();
  const [project, account, session] = await Promise.all([
    one<{ id: string }>(`select id from projects where order_id = $1`, [order.id]),
    one<{ id: string }>(`select id from users where lower(email) = lower($1)`, [order.email]),
    getUser(),
  ]);

  return (
    <OrderStatus
      token={t!}
      order={{
        id: order.id,
        packageLabel: `${order.category === "long" ? "Long-form" : "Short-form"} ${order.package_name}`,
        videos: pkg?.videoLabel ?? `${order.videos_included} videos`,
        amountUsd: order.amount_usd,
        name: order.name,
        email: order.email,
        paymentStatus: order.payment_status,
        paymentProvider: order.payment_provider,
        agreementStatus: order.agreement_status,
        agreementProvider: order.agreement_provider,
        signerName: order.agreement_signer_name,
        signedAt: order.agreement_signed_at ? new Date(order.agreement_signed_at).toISOString() : null,
      }}
      agreementText={isPaid(order) ? (order.agreement_document ?? buildAgreement(order)) : null}
      esign={{ provider: esign.id, verified: esign.verified, demoAllowed: demoAgreementsAllowed() }}
      projectId={project?.id ?? null}
      accountExists={Boolean(account)}
      sessionMatches={Boolean(session && session.email.toLowerCase() === order.email.toLowerCase())}
    />
  );
}
