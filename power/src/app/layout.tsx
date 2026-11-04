import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Archivo } from "next/font/google";
import "./globals.css";
import { SiteTracker } from "@/components/SiteTracker";
import { TryButton } from "@/components/TryButton";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "POWER — Content that commands attention", template: "%s · POWER" },
  description:
    "POWER is a premium content production studio: long-form and short-form editing, motion design and Blender 3D, content strategy, scripting and distribution.",
  keywords: ["video editing", "short-form editing", "motion graphics", "Blender animation", "content strategy", "YouTube editing"],
  openGraph: {
    type: "website",
    siteName: "POWER",
    title: "POWER — Content that commands attention",
    description: "From the first frame to the final post, POWER turns your ideas and footage into content worth watching.",
    url: siteUrl,
  },
  twitter: { card: "summary_large_image", title: "POWER — Content that commands attention" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0B0B0D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${archivo.variable}`}>
      <body className="font-sans">
        {children}
        <SiteTracker />
        <TryButton />
      </body>
    </html>
  );
}
