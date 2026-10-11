import type { MetadataRoute } from "next";
import { site } from "@/content/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/checkout/", "/auth/", "/admin", "/settings", "/projects", "/reset-password"] }],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
