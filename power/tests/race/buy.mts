// One "server instance": provisions its share of orders, all starting at the same instant as the other instances.
import { provisionPaidOrder } from "../../src/lib/server/booster";
const [, , startAt, ...orderIds] = process.argv;
await new Promise((r) => setTimeout(r, Math.max(0, Number(startAt) - Date.now())));
const out = await Promise.all(orderIds.map(async (o) => ({ o, ...(await provisionPaidOrder(o)) })));
console.log(JSON.stringify(out));
process.exit(0);
