/**
 * Global site configuration. Values marked CLIENT-APPROVAL are assumptions
 * made during the build and must be confirmed before launch (see HANDOVER.md).
 */
export const site = {
  name: "Era AI",
  shortName: "Era",
  /** Canonical origin. Set NEXT_PUBLIC_SITE_URL in production. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  tagline: "Motion graphics and editing, built from your brief.",
  description:
    "Era AI edits your footage and builds the motion around it — captions, pop-up graphics, full motion design and hybrid edits. Pick your style in minutes, upload your footage, pay with credits.",
  /** CLIENT-APPROVAL: real support inbox. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "eraaistudios1@gmail.com",
} as const;

/**
 * The business behind Era AI: a sole proprietorship (Einzelunternehmen) in Germany. The owner's
 * name and postal address are required by German law on the legal pages; set them in Vercel
 * (NEXT_PUBLIC_LEGAL_NAME, NEXT_PUBLIC_LEGAL_ADDRESS, optional NEXT_PUBLIC_VAT_ID). Until they are
 * set, the imprint and footer show the placeholders below instead of inventing them.
 */
export const business = {
  tradingName: "Era AI",
  form: "sole proprietorship (Einzelunternehmen)",
  country: "Germany",
  owner: process.env.NEXT_PUBLIC_LEGAL_NAME?.trim() || null,
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || null,
  vatId: process.env.NEXT_PUBLIC_VAT_ID?.trim() || null,
  /** Small business under §19 UStG (Kleinunternehmerregelung): no VAT is charged. Pending the owner's confirmation of registration. */
  smallBusinessVat: true,
} as const;

/** Shown where the legal name or address is required but not set yet. */
export const legalPlaceholder = { owner: "[Legal name]", address: "[Business address]" } as const;

export const primaryNav = [
  { href: "/pricing", label: "Pricing" },
  { href: "/style-lab", label: "Style Test" },
  { href: "/create", label: "Create" },
  { href: "/chat", label: "Chat" },
  { href: "/community", label: "Community" },
] as const;

export const footerNav = {
  Product: [
    { href: "/style-lab", label: "Style Test" },
    { href: "/chat", label: "Chat with VIVI" },
    { href: "/create", label: "Create a video" },
    { href: "/create?mode=edit", label: "Upload footage" },
    { href: "/pricing", label: "Pricing & credits" },
    { href: "/pricing#priority", label: "Priority queue" },
    { href: "/developers", label: "API & MCP" },
    { href: "/creators", label: "Era for Creators" },
    { href: "/community", label: "Community marketplace" },
  ],
  Explore: [
    { href: "/#looks", label: "Looks" },
    { href: "/#captions", label: "Caption styles" },
    { href: "/#motion", label: "Motion types" },
    { href: "/#process", label: "How it works" },
    { href: "/#faq", label: "FAQ" },
  ],
  Account: [
    { href: "/signup", label: "Sign up" },
    { href: "/login", label: "Log in" },
    { href: "/projects", label: "My projects" },
    { href: "/settings", label: "Settings" },
    { href: "/community/dashboard", label: "My templates & earnings" },
    { href: "/support", label: "Support" },
  ],
  Legal: [
    { href: "/terms", label: "Terms of service" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/refunds", label: "Refunds & cancellation" },
    { href: "/imprint", label: "Imprint (Impressum)" },
    { href: "/legal/acceptable-use", label: "Acceptable use" },
    { href: "/legal/api-terms", label: "API terms" },
    { href: "/legal/cookies", label: "Cookies & storage" },
    { href: "/legal/credits", label: "Video credits" },
  ],
} as const;
