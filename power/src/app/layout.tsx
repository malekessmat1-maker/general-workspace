import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SiteTracker } from "@/components/SiteTracker";
import { TikTokPixel } from "@/components/TikTokPixel";
import { TryButton } from "@/components/TryButton";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "POWER Studios — Video Editing & Content Production Studio", template: "%s · POWER Studios" },
  description:
    "POWER Studios (powerstudios.online) is a premium video editing and content production studio for creators and brands: long-form and short-form editing, motion graphics, Blender 3D, content strategy and posting.",
  keywords: ["POWER Studios", "POWER", "powerstudios", "Power Studios video editing", "video editing", "short-form editing", "motion graphics", "Blender animation", "content strategy", "YouTube editing"],
  openGraph: {
    type: "website",
    siteName: "POWER Studios",
    title: "POWER Studios — Video Editing & Content Production Studio",
    description: "From the first frame to the final post, POWER Studios turns your ideas and footage into content worth watching.",
    url: siteUrl,
  },
  twitter: { card: "summary_large_image", title: "POWER Studios — Video Editing & Content Production Studio" },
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
        <TikTokPixel />
        <TryButton />
      </body>
    </html>
  );
}
