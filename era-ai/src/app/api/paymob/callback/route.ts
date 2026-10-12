import { NextResponse } from "next/server";
import { notifyOps } from "@/lib/notify";
import { verifyCallback } from "@/lib/paymob-core";
import { paymobConfigured, paymobHmacSecret, recordPaymobPurchase } from "@/lib/paymob";

/** Paymob's server-to-server "transaction processed" callback: the authoritative record of a card payment. */
export async function POST(req: Request) {
  if (!paymobConfigured()) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  const txn = verifyCallback(body, new URL(req.url).searchParams.get("hmac"), paymobHmacSecret());
  if (!txn) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  try {
    const recorded = await recordPaymobPurchase(txn);
    if (recorded.ok) await notifyOps(`New order: ${recorded.productName}`, `Paymob order ${txn.orderId} (transaction ${txn.transactionId}), ${txn.amount} ${txn.currency}.`, `paymob-${txn.orderId}`);
  } catch (err) {
    console.error("[paymob callback] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
