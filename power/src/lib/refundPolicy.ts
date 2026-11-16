// POWER's refund & cancellation policy, exactly as written by POWER.
// Shown in the footer and on /refund-policy.

export const SUPPORT_EMAIL = "contact@powerstudios.online";
export const SUPPORT_PHONE = "0122 911 9712";
export const SUPPORT_TEL = "+201229119712";
export const SUPPORT_WHATSAPP = "https://wa.me/201229119712";

export const REFUND_POLICY = {
  title: "POWER — Refund & Cancellation Policy",
  effective: "Effective Date: October 28, 2026",
  intro: [
    "At POWER, we provide professional video editing, content creation, and marketing services. Due to the time, resources, and creative work involved, we maintain a strict refund policy.",
    "By purchasing any POWER service, you acknowledge and agree to the following terms.",
  ],
  sections: [
    {
      h: "1. Refunds Before Work Begins",
      p: [
        "Customers may request a full refund only if POWER has not yet started working on their order.",
        "Once our team begins any part of the service, the order becomes non-refundable, except where required by applicable law.",
      ],
    },
    {
      h: "2. Strict No-Refund Policy After Work Begins",
      strong: "ALL PAYMENTS ARE FINAL AND NON-REFUNDABLE ONCE WORK HAS STARTED.",
      p: ["Work is considered started when our team begins any service-related activity, including:"],
      list: [
        "Reviewing or preparing customer footage.",
        "Video editing or post-production.",
        "Scripting, research, or content planning.",
        "Creating motion graphics or animations.",
        "Developing marketing strategies or other purchased services.",
      ],
      after: ["Once work begins, customers are not eligible for full or partial refunds, including for unused portions of a package, except where required by law."],
    },
    {
      h: "3. Completed and Delivered Services",
      p: [
        "All completed and delivered services are non-refundable, subject to applicable consumer protection laws.",
        "Customer dissatisfaction with creative choices, changes in personal preferences, or a decision to discontinue the project does not qualify for a refund.",
        "Customers may request revisions according to the terms of their purchased package.",
      ],
    },
    {
      h: "4. Monthly Subscriptions and Cancellations",
      p: [
        "Customers may cancel their subscriptions at any time to prevent future renewals.",
        "Cancellation does not automatically entitle customers to a refund for the current billing period once work has begun.",
        "Services already in progress will continue according to the agreed package terms unless otherwise arranged.",
      ],
    },
    {
      h: "5. Results and Performance",
      p: [
        "POWER does not guarantee specific results, including views, followers, engagement, conversions, or revenue, unless explicitly agreed in writing.",
        "Failure to achieve a particular performance outcome does not qualify a customer for a refund.",
      ],
    },
    {
      h: "6. Delivery and Revisions",
      p: [
        "POWER is committed to delivering the services purchased by each customer.",
        "If a customer identifies an issue with their completed work, they should contact our support team to request corrections within the agreed scope.",
        "If POWER fails to provide a purchased service, any legally required remedies remain available.",
      ],
    },
    {
      h: "7. Payment Disputes",
      p: [
        "Customers are encouraged to contact POWER directly to resolve billing or delivery concerns before initiating a payment dispute.",
        "POWER maintains payment confirmations, invoices, project activity records, and delivery confirmations to document services performed.",
        "This policy does not restrict customers' statutory rights or their ability to raise legitimate disputes with their payment provider.",
      ],
    },
    {
      h: "8. Acceptance of Policy",
      p: [
        "By completing a purchase, the customer confirms that they have reviewed and accepted POWER's refund policy.",
        "Once POWER begins working on an order, the payment is final and non-refundable, except where required by applicable law.",
      ],
    },
  ] as { h: string; strong?: string; p: string[]; list?: string[]; after?: string[] }[],
  signoff: "POWER — Create Better. Grow Faster.",
};
