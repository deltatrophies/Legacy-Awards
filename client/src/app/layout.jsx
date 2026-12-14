import { Analytics } from "@vercel/analytics/next";
import "../styles/global/fonts.css";
import "../styles/global/award-arts-next.css";
import "../styles/global/base.css";
import "../styles/global/luxury-system.css";
import "../styles/global/commerce-polish.css";
import "../styles/global/product-polish.css";
import "../styles/components/campaign-hero.css";
import "../styles/global/brand.css";

export const metadata = {
  metadataBase: new URL("https://www.awardarts.in"),
  title: { default: "Award Arts — Premium Trophies, Awards & Mementos", template: "%s | Award Arts" },
  description: "Premium trophies, medals, plaques and custom awards for corporate, school and sporting recognition across India.",
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/brand/award-arts-icon-32.png", sizes: "32x32", type: "image/png" }, { url: "/brand/award-arts-icon-64.png", sizes: "64x64", type: "image/png" }], apple: "/brand/award-arts-icon-180.png" },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined, other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Award Arts",
    title: "Award Arts — Premium Trophies, Awards & Mementos",
    description: "Thoughtfully crafted awards that make every recognition moment memorable.",
    url: "https://www.awardarts.in",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      {/* Browser extensions can add attributes to body before React hydrates. */}
      <body suppressHydrationWarning>
        <noscript><style>{`.first-load-loader{display:none!important}[style*="opacity:0"],[style*="opacity: 0"]{opacity:1!important;transform:none!important}.will-change-transform{transform:none!important}`}</style></noscript>
        {children}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
