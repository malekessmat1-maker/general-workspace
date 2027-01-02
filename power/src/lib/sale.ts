// Site-wide sale (Black Friday). One place controls every price on the site and every amount charged at checkout:
// plan cards, Try us out, business services, the checkout pages and the server-side checkout APIs all read this.
// To end or change the sale, edit SALE (or let it end on its own at endsAt).

export const SALE = {
  label: "Black Friday",
  percent: 0, // Black Friday 2026 ended; set e.g. 50 with a new endsAt to run another sale
  /** Sale is on until this moment (Cairo time). */
  endsAt: "2026-12-01T00:00:00+02:00",
};

export const saleActive = (now = Date.now()) => SALE.percent > 0 && now < Date.parse(SALE.endsAt);

/** Price after the sale discount, rounded down to the cent (499.99 → 249.99). Unchanged when no sale is on. */
export function salePrice(n: number, now = Date.now()) {
  if (!saleActive(now)) return n;
  return Math.floor(Math.round(n * (100 - SALE.percent) * 100) / 100) / 100;
}

/** "Ends Monday, Nov 30" */
export const saleEndsLabel = () => {
  const d = new Date(Date.parse(SALE.endsAt) - 1);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "Africa/Cairo" });
};
