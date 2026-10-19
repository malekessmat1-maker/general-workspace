import { business, site } from "@/content/site";

/** Who runs Era AI, as the legal pages state it. Never invents the owner's name or address. */
export function BusinessIdentity() {
  return (
    <span>
      {business.tradingName} is operated by {business.owner ?? "its owner"} as a {business.form}{" "}
      {business.address ? `at ${business.address}` : `based in ${business.city}, ${business.country}`}
      {business.vatId ? ` (tax registration number ${business.vatId})` : ""}. Email: <a className="underline" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
    </span>
  );
}
