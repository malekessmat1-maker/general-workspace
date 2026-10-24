import { getPackage, formatUsd, categoryLabel } from "./catalog";

export interface AgreementInput {
  id: string;
  package_id: string;
  name: string;
  email: string;
  brand: string | null;
  amount_usd: number;
  has_footage: boolean;
}

export const AGREEMENT_VERSION = "2026-10-template-v1";

/** Generates the POWER service agreement for an order. TEMPLATE — have counsel review before use. */
export function buildAgreement(o: AgreementInput, date = new Date()) {
  const pkg = getPackage(o.package_id);
  const pkgName = pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : o.package_id;
  const deliverables = pkg ? pkg.videoLabel : "as described in the order";
  const includes = pkg ? pkg.includes.map((i) => `   • ${i}`).join("\n") : "";
  const client = o.brand ? `${o.name} (${o.brand})` : o.name;
  const posting = pkg?.managedPosting
    ? "This package includes managed posting. The Client authorizes POWER to create and/or operate the agreed social accounts solely to publish approved content, and may revoke this authorization at any time in writing."
    : "This package does not include managed posting. The Client is responsible for publishing delivered files.";

  return `POWER SERVICE AGREEMENT
TEMPLATE — HAVE COUNSEL REVIEW BEFORE USE
Version ${AGREEMENT_VERSION} · Order ${o.id} · ${date.toISOString().slice(0, 10)}

1. PARTIES
This agreement is between POWER ("POWER", "we") and ${client}, reachable at ${o.email} ("Client").

2. SERVICES
POWER will provide the ${pkgName} package: ${deliverables}.
Included:
${includes}
${o.has_footage ? "The Client will supply footage for editing." : "The Client has indicated they do not yet have footage. Where the package includes scripting, POWER will provide ideas and scripts before recording; where it does not, the Client must supply footage before editing can begin."}
POWER does not provide thumbnail design under this agreement.

3. FEES AND PAYMENT
The total fee is ${formatUsd(o.amount_usd)} USD, payable in full in advance through POWER's payment provider. Production begins after payment is confirmed and this agreement is signed.

4. CLIENT MATERIALS AND RIGHTS
The Client confirms they own or are licensed to use all footage, music, logos, likenesses and other materials they supply, and grants POWER a limited licence to use them solely to perform the services. The Client is responsible for obtaining releases from people appearing in supplied footage.

5. REVISIONS
Each deliverable follows a structured revision process: the Client submits consolidated feedback through the client portal, and POWER applies revisions within the scope of the original brief. The number of revision rounds per deliverable is as agreed for this order; requests outside the original brief may be quoted separately. Unlimited revisions are not included unless agreed in writing.

6. DELIVERY AND OWNERSHIP
Completed files are delivered through the client portal. On full payment, the Client owns the final delivered videos. POWER retains ownership of its project files, templates, tools and pre-existing assets, and may showcase delivered work only with the Client's written permission.

7. DISTRIBUTION
${posting}

8. TIMELINES AND COMMUNICATION
Turnaround depends on timely receipt of materials and feedback. Delays in Client materials or feedback extend timelines accordingly.

9. CONFIDENTIALITY
Each party will keep the other's non-public information confidential and use it only to perform this agreement.

10. LIMITATION OF LIABILITY
To the extent permitted by law, POWER's total liability under this agreement is limited to the fees paid for this order. POWER does not guarantee specific views, followers, revenue or other performance outcomes.

11. TERM AND TERMINATION
This agreement covers the package above. Either party may terminate for material breach not remedied within 14 days of written notice. Refunds, if any, will be handled in line with work already performed.

12. GOVERNING LAW
[To be completed by counsel.]

Signed electronically by the Client.`;
}
