import type { MetadataRoute } from "next";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Accounts, orders and payment pages (some links carry private tokens) stay out of search.
      disallow: ["/admin", "/admin-login", "/api/", "/checkout", "/login", "/order", "/pay/", "/portal", "/welcome/", "/invoice/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
