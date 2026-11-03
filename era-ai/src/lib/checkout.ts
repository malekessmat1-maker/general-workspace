import "server-only";
import {
  apiAccess,
  creditPacks,
  displayPlanCredits,
  findProduct,
  priority,
} from "@/content/pricing";

/** What a buyer is charged for one product, as shown on the payment page and receipt. */
export function checkoutItem(productId: string) {
  const product = findProduct(productId);
  if (!product) return null;
  const pack = creditPacks.find((p) => p.id === product.id);
  const description = pack
    ? `${displayPlanCredits(pack).toLocaleString("en-US")} editing credits`
    : product.id === apiAccess.id
      ? apiAccess.detail
      : priority.detail;
  return { product, pack, name: `Era AI — ${product.name}`, description };
}
