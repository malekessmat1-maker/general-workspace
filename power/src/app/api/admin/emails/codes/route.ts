import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { sentCodes } from "@/lib/server/codeLedger";
import { q } from "@/lib/server/db";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Admin: download every client code that was emailed, as a spreadsheet (CSV). */
export const GET = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const rows = await sentCodes();
  if (new URL(req.url).searchParams.get("format") === "json") {
    // With the exact text each customer received (audit / automated checks).
    const bodies = await q<{ order_id: string; body_text: string | null }>(`select order_id, body_text from email_log where kind = 'purchase' and order_id is not null`);
    const byOrder = new Map(bodies.map((b) => [b.order_id, b.body_text]));
    return Response.json(rows.map((r) => ({ ...r, bodyText: r.orderId ? (byOrder.get(r.orderId) ?? null) : null })), { headers: { "cache-control": "no-store" } });
  }
  const head = ["Sent at (UTC)", "Customer email", "Plan", "Amount (USD)", "Client code", "Order", "Invoice", "Email status", "Code check", "Notes"];
  const lines = rows.map((r) =>
    [r.sentAt, r.email, r.plan, r.amount?.toFixed(2), r.code, r.orderId, r.invoice, r.status, r.check === "ok" ? "OK" : "PROBLEM", r.check === "ok" ? r.error ?? "" : r.checkNote].map(cell).join(","),
  );
  return new Response([head.join(","), ...lines].join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="power-client-codes-sent.csv"`, "cache-control": "no-store" },
  });
});
