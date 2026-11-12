import type { MetadataRoute } from "next";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl, priority: 1 },
    { url: `${siteUrl}/try`, priority: 0.8 },
    { url: `${siteUrl}/business`, priority: 0.8 },
    { url: `${siteUrl}/refund-policy`, priority: 0.3 },
  ];
}
