import { business, site } from "@/content/site";

/** Who runs Era AI, as the legal pages state it. Never invents the owner's name or address. */
export function BusinessIdentity() {
  return (
    <span>
      {business.tradingName} is a {business.form} in {business.country}
      {business.owner ? `, owned and run by ${business.owner}` : ""}
      {business.address ? `, ${business.address}` : ""}
      {business.vatId ? ` (VAT ID ${business.vatId})` : ""}. Email: <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
    </span>
  );
}
