import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, Instrument_Serif, JetBrains_Mono, Montserrat, Noto_Sans_Arabic, Oswald, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import { ConvexClientProvider } from "@/components/auth/ConvexClientProvider";
import { Providers } from "@/components/layout/Providers";
import { convexUrl, onConvex } from "@/lib/backend";
import { FooterGate } from "@/components/layout/FooterGate";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ChapterRail } from "@/components/layout/ChapterRail";
import { ThemeScript } from "@/components/layout/ThemeScript";
import { site } from "@/content/site";
import { PreviewBar } from "@/components/ui/PreviewBar";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", axes: ["opsz", "wdth"], display: "swap" });
// "optional" avoids a late re-paint of body text on slow connections (protects LCP); the
// size-adjusted fallback is visually near-identical on a first, uncached visit.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "optional" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", preload: false });
// Arabic glyphs (prompts, captions, chat) fall back to Noto Sans Arabic instead of a system font. Only
// downloads where Arabic text actually appears (unicode-range), so English pages pay nothing for it.
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap", preload: false });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--font-instrument", display: "swap", preload: false });
// Caption faces for the templates and the creators' font picker. Not preloaded: each downloads only
// where a caption actually uses it.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair", display: "swap", preload: false });
const montserrat = Montserrat({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-montserrat", display: "swap", preload: false });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", display: "swap", preload: false });

const IMPACT_SITE_VERIFICATION = "21fc2802-4584-488d-9ddd-0c2fb5c9a637";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — Motion graphics & video editing`, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: site.name, url: "/", title: `${site.name} — Motion graphics & video editing`, description: site.description },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // Phones: draw under the notch/home bar (pages pad with the safe-area insets), and let the keyboard
  // shrink the page on Android so bottom composers stay above it.
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f0e8" },
    { media: "(prefers-color-scheme: dark)", color: "#08090c" },
  ],
};

const organizationLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: site.url,
  logo: `${site.url}/icon.svg`,
  email: site.contactEmail,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${bricolage.variable} ${inter.variable} ${arabic.variable} ${jetbrains.variable} ${serif.variable} ${jakarta.variable} ${playfair.variable} ${montserrat.variable} ${oswald.variable}`}
    >
      <head>
        <ThemeScript />
        {/* Impact.com (BytePlus affiliate programme) site ownership check */}
        <meta name="impact-site-verification" {...{ value: IMPACT_SITE_VERIFICATION }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <PreviewBar />
        <span hidden>{`Impact-Site-Verification: ${IMPACT_SITE_VERIFICATION}`}</span>
        <AuthProviders>
          <Providers>
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
            <ChapterRail />
            <FooterGate>
              <SiteFooter />
            </FooterGate>
          </Providers>
        </AuthProviders>
      </body>
    </html>
  );
}

/**
 * Convex Auth's session for the browser (ERA_BACKEND=convex only). It reads the session cookie, so on Convex every
 * page renders per request; on Supabase nothing is added and pages stay as they were.
 * shouldHandleCode=false: Era's codes are typed into the form, never sent as ?code= links.
 */
function AuthProviders({ children }: { children: React.ReactNode }) {
  if (!onConvex() || !convexUrl()) return <>{children}</>;
  return (
    <ConvexAuthNextjsServerProvider shouldHandleCode={false}>
      <ConvexClientProvider>{children}</ConvexClientProvider>
    </ConvexAuthNextjsServerProvider>
  );
}
