import type { MetadataRoute } from "next";
import { SERVICE_PAGES } from "@/lib/servicePages";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  // Build time = last change: the site is redeployed whenever its content changes.
  const lastModified = new Date();
  return [
    { url: siteUrl, priority: 1, changeFrequency: "weekly", lastModified },
    { url: `${siteUrl}/try`, priority: 0.8, changeFrequency: "monthly", lastModified },
    { url: `${siteUrl}/business`, priority: 0.8, changeFrequency: "monthly", lastModified },
    ...SERVICE_PAGES.map((s) => ({ url: `${siteUrl}/services/${s.slug}`, priority: 0.8, changeFrequency: "monthly" as const, lastModified })),
    { url: `${siteUrl}/free-video`, priority: 0.7, changeFrequency: "monthly", lastModified },
    { url: `${siteUrl}/privacy`, priority: 0.3, changeFrequency: "yearly", lastModified },
    { url: `${siteUrl}/terms`, priority: 0.3, changeFrequency: "yearly", lastModified },
    { url: `${siteUrl}/refund-policy`, priority: 0.3, changeFrequency: "yearly", lastModified },
  ];
}
