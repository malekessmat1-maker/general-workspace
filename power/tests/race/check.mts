// Verifies: every paid order has exactly one code, no code is shared, and each code logs into its own portal only.
import { q } from "../../src/lib/server/db";
import { resolveClientCode } from "../../src/lib/server/booster";
import { verifyOrderCode } from "../../src/lib/server/accountEmails";
const rows = await q<{ order_id: string; id: string; portal_code: string; package_id: string }>(
  `select p.order_id, p.id, p.portal_code, o.package_id from projects p join orders o on o.id = p.order_id where o.id like 'ord_R%' order by o.id`,
);
const orders = await q<{ n: number }>(`select count(*)::int n from orders where id like 'ord_R%'`);
const codes = rows.map((r) => r.portal_code);
const dupCodes = codes.length - new Set(codes).size;
const sheetDup = await q<{ n: number }>(`select count(*)::int n from (select code_plain from client_codes where code_plain is not null group by code_plain having count(*) > 1) x`);
const labelDup = await q<{ n: number }>(`select count(*)::int n from (select label from client_codes group by label having count(*) > 1) x`);
const ordersWithTwo = await q<{ n: number }>(`select count(*)::int n from (select order_id from client_codes where order_id is not null group by order_id having count(*) > 1) x`);
let loginOk = 0, checkOk = 0;
const bad: string[] = [];
for (const r of rows) {
  const l = await resolveClientCode(r.portal_code);
  if (l.ok && l.projectId === r.id) loginOk++; else bad.push(`${r.order_id}: login → ${JSON.stringify(l)}`);
  const v = await verifyOrderCode(r.order_id, r.portal_code, r.id);
  if (!v) checkOk++; else bad.push(`${r.order_id}: check → ${v}`);
}
const fromSheet = await q<{ n: number }>(`select count(*)::int n from client_codes where order_id like 'ord_R%' and code_cipher is not null`);
const generated = await q<{ n: number }>(`select count(*)::int n from client_codes where order_id like 'ord_R%' and code_cipher is null`);
console.log(JSON.stringify({ paidOrders: orders[0].n, portals: rows.length, distinctCodes: new Set(codes).size, duplicateCodes: dupCodes, sheetCodeDuplicates: sheetDup[0].n, labelDuplicates: labelDup[0].n, ordersWithTwoCodes: ordersWithTwo[0].n, codesFromSheet: fromSheet[0].n, newCodesGenerated: generated[0].n, loginsToOwnPortal: loginOk, safetyChecksPassed: checkOk, problems: bad.slice(0, 5) }, null, 1));
process.exit(0);
