import type { MetadataRoute } from "next";
import { site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: { path: string; priority: number }[] = [
    { path: "/", priority: 1 },
    { path: "/pricing", priority: 0.9 },
    { path: "/style-lab", priority: 0.9 },
    { path: "/creators", priority: 0.9 },
    { path: "/creators/dna", priority: 0.7 },
    { path: "/support", priority: 0.5 },
    { path: "/developers", priority: 0.6 },
    { path: "/create", priority: 0.9 },
    { path: "/video", priority: 0.8 },
    { path: "/voice", priority: 0.8 },
    { path: "/edit", priority: 0.8 },
    { path: "/signup", priority: 0.6 },
    { path: "/terms", priority: 0.3 },
    { path: "/privacy", priority: 0.3 },
    { path: "/refunds", priority: 0.3 },
    { path: "/legal-notice", priority: 0.3 },
    { path: "/legal/acceptable-use", priority: 0.3 },
    { path: "/legal/api-terms", priority: 0.3 },
    { path: "/legal/cookies", priority: 0.3 },
  ];
  return routes.map((r) => ({ url: `${site.url}${r.path}`, changeFrequency: "monthly", priority: r.priority }));
}
