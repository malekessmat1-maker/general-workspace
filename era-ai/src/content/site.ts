import { siteUrl } from "../lib/site.ts";

/**
 * Global site configuration. Values marked CLIENT-APPROVAL are assumptions
 * made during the build and must be confirmed before launch (see HANDOVER.md).
 */
export const site = {
  name: "Era AI",
  shortName: "Era",
  /** Canonical origin: SITE_URL at run time (server), else NEXT_PUBLIC_SITE_URL (lib/site.ts). */
  get url(): string {
    return siteUrl();
  },
  tagline: "Footage in. Motion out.",
  description:
    "Era is an AI video editor. Upload your clips, say what you want, and get a finished edit with cuts, captions, motion graphics and sound, ready to post.",
  /** CLIENT-APPROVAL: real support inbox. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "eraaistudios1@gmail.com",
} as const;

/**
 * The business behind Era AI: a sole proprietorship operated by its owner in Cairo, Egypt. The
 * owner's name and postal address appear on the legal notice, footer and legal pages; set them in Vercel
 * (NEXT_PUBLIC_LEGAL_NAME, NEXT_PUBLIC_LEGAL_ADDRESS, optional NEXT_PUBLIC_VAT_ID). Until they are
 * set, the legal notice and footer show the placeholders below instead of inventing them.
 */
export const business = {
  tradingName: "Era AI",
  form: "sole proprietorship",
  city: "Cairo",
  country: "Egypt",
  governingLaw: "the Arab Republic of Egypt",
  owner: process.env.NEXT_PUBLIC_LEGAL_NAME?.trim() || null,
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || null,
  vatId: process.env.NEXT_PUBLIC_VAT_ID?.trim() || null,
} as const;

/** How taxes are stated wherever prices are. */
export const TAX_NOTE = "Prices in USD; any applicable taxes are shown at checkout.";

/** Shown where the legal name or address is required but not set yet. */
export const legalPlaceholder = { owner: "[Legal name]", address: "[Business address]" } as const;

/**
 * The top navigation: the all-in-one Studio first, then each tool on its own, then prices. `hint` is the one line the
 * mobile menu shows under each name.
 */
export const primaryNav = [
  { href: "/chat", label: "Studio", hint: "One prompt: Era makes the clips, the voice and the edit" },
  { href: "/video", label: "AI Video", hint: "Generate AI video clips from a description" },
  { href: "/voice", label: "Voice", hint: "Clone your voice, make a voiceover, dub a video" },
  { href: "/editor", label: "Editor", hint: "Edit by hand on a timeline: trim, split, captions, sounds" },
  { href: "/clips", label: "Clips", hint: "Turn a long video into short, edited clips" },
  { href: "/pricing", label: "Pricing", hint: "Plans and credits" },
] as const;

export const footerNav = {
  Product: [
    { href: "/chat", label: "Studio" },
    { href: "/video", label: "AI Video" },
    { href: "/voice", label: "Voice" },
    { href: "/edit", label: "Edit your footage" },
    { href: "/editor", label: "Timeline editor" },
    { href: "/clips", label: "Long video to clips" },
    { href: "/pricing", label: "Pricing" },
    { href: "/developers", label: "API & MCP" },
  ],
  Company: [
    { href: "/#samples", label: "Examples" },
    { href: "/#process", label: "How it works" },
    { href: "/#faq", label: "FAQ" },
    { href: "/support", label: "Support" },
    { href: "/status", label: "System status" },
    { href: "/projects", label: "My projects" },
    { href: "/settings", label: "Settings" },
  ],
  Legal: [
    { href: "/terms", label: "Terms" },
    { href: "/privacy", label: "Privacy" },
    { href: "/refunds", label: "Refunds" },
    { href: "/legal-notice", label: "Legal notice" },
    { href: "/legal/acceptable-use", label: "Acceptable use" },
    { href: "/legal/cookies", label: "Cookies" },
    { href: "/legal/credits", label: "Video credits" },
  ],
} as const;

/** The one-line footer under app screens (studio, projects, settings, tools). */
export const appFooterNav = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/support", label: "Support" },
  { href: "/status", label: "Status" },
  { href: "/pricing", label: "Pricing" },
] as const;
