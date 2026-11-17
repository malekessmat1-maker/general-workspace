import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SiteTracker } from "@/components/SiteTracker";
import { TryButton } from "@/components/TryButton";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "POWER Studios — Content that commands attention", template: "%s · POWER Studios" },
  description:
    "POWER Studios is a premium content production studio: long-form and short-form editing, motion design and Blender 3D, content strategy, scripting and distribution.",
  keywords: ["POWER Studios", "video editing", "short-form editing", "motion graphics", "Blender animation", "content strategy", "YouTube editing"],
  openGraph: {
    type: "website",
    siteName: "POWER Studios",
    title: "POWER Studios — Content that commands attention",
    description: "From the first frame to the final post, POWER Studios turns your ideas and footage into content worth watching.",
    url: siteUrl,
  },
  twitter: { card: "summary_large_image", title: "POWER Studios — Content that commands attention" },
  robots: { index: true, follow: true },
  // Search Console / Bing Webmaster ownership codes (set in Cloudflare variables or here once issued).
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: "#F7F7F7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans">
        {children}
        <SiteTracker />
        <TryButton />
      </body>
    </html>
  );
}
