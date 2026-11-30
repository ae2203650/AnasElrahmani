import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Cormorant_Garamond, DM_Sans } from "next/font/google";
import "./globals.css";

/* Self-hosted through next/font: no render-blocking request to Google and no
   layout shift. Cormorant and DM Sans are variable fonts, so each style is a
   single file covering every weight the site uses. */
const display = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});
const serif = Cormorant_Garamond({
  weight: "variable",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif",
});
const sans = DM_Sans({
  weight: "variable",
  style: ["normal"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const SITE_URL = "https://www.anaselrahmani.dev";
const TITLE = "Anas Elrahmani | CS Student & AI Researcher";
const DESCRIPTION =
  "Portfolio of Anas Elrahmani, Computer Science student at Qatar University focused on machine learning, computer vision, large language models, and full stack web development.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | Anas Elrahmani" },
  description: DESCRIPTION,
  keywords: [
    "Anas Elrahmani",
    "AI Researcher",
    "Machine Learning",
    "Computer Vision",
    "Multimodal LLMs",
    "Computer Science",
    "Qatar University",
    "Portfolio",
  ],
  authors: [{ name: "Anas Elrahmani", url: SITE_URL }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Anas Elrahmani",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  /* favicon.ico, icon.svg, apple-icon.png, opengraph-image.tsx and
     twitter-image.tsx live in app/ and are wired up by Next's file conventions. */
};

export const viewport: Viewport = {
  themeColor: "#F5F2EB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
