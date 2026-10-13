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

export const primaryNav = [
  { href: "/pricing", label: "Pricing" },
  { href: "/style-lab", label: "Style Test" },
  { href: "/create", label: "Create" },
  { href: "/chat", label: "Chat" },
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
  ],
  Explore: [
    { href: "/#looks", label: "Looks" },
    { href: "/#captions", label: "Caption styles" },
    { href: "/#motion", label: "Motion types" },
    { href: "/#process", label: "How it works" },
    { href: "/#faq", label: "FAQ" },
  ],
  Account: [
    { href: "/signup", label: "Sign up free" },
    { href: "/login", label: "Log in" },
    { href: "/projects", label: "My projects" },
    { href: "/settings", label: "Settings" },
    { href: "/support", label: "Support" },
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
