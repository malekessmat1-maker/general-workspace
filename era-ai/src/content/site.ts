/**
 * Global site configuration. Values marked CLIENT-APPROVAL are assumptions
 * made during the build and must be confirmed before launch (see HANDOVER.md).
 */
export const site = {
  name: "Era AI",
  shortName: "Era",
  /** Canonical origin. Set NEXT_PUBLIC_SITE_URL in production. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  tagline: "Your vision. Beautifully in motion.",
  description:
    "Era AI turns your footage and ideas into polished videos — captions, editing and motion designed around your brand. Pick a style, upload footage or describe an idea, and pay with credits.",
  /** CLIENT-APPROVAL: real support inbox. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "eraaistudios1@gmail.com",
} as const;

export const primaryNav = [
  { href: "/create", label: "Create" },
  { href: "/templates", label: "Templates" },
  { href: "/style-lab", label: "Style Test" },
  { href: "/chat", label: "Chat" },
  { href: "/pricing", label: "Pricing" },
] as const;

export const footerNav = {
  Product: [
    { href: "/create", label: "Create a video" },
    { href: "/create?mode=edit", label: "Upload footage" },
    { href: "/chat", label: "Chat with VIVI" },
    { href: "/style-lab", label: "Style Test" },
    { href: "/developers", label: "API & MCP" },
  ],
  Explore: [
    { href: "/templates", label: "Template library" },
    { href: "/#examples", label: "Examples" },
    { href: "/#demo", label: "Caption & motion demo" },
    { href: "/#how", label: "How it works" },
    { href: "/pricing", label: "Pricing" },
    { href: "/pricing#faq", label: "FAQ" },
  ],
  Account: [
    { href: "/signup", label: "Sign up free" },
    { href: "/login", label: "Log in" },
    { href: "/projects", label: "My projects" },
    { href: "/settings", label: "Settings" },
  ],
  Legal: [
    { href: "/legal/terms", label: "Terms of service" },
    { href: "/legal/privacy", label: "Privacy policy" },
    { href: "/legal/acceptable-use", label: "Acceptable use" },
    { href: "/legal/api-terms", label: "API terms" },
    { href: "/legal/refunds", label: "Refunds & credits" },
    { href: "/legal/cookies", label: "Cookies & storage" },
    { href: "/legal/credits", label: "Video credits" },
  ],
} as const;
