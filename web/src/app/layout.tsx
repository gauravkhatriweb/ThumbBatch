import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const SITE_URL = "https://thumb-batch.vercel.app";

export const viewport: Viewport = {
  themeColor: "#09090B",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ThumbBatch — Download YouTube Thumbnails in Bulk, Privately",
    template: "%s | ThumbBatch",
  },
  description:
    "Free, open-source Chrome extension to scan entire YouTube channels, pick verified thumbnail quality and format (JPG, PNG, WebP), and download bulk ZIP archives locally with zero backend or tracking.",
  keywords: [
    "YouTube thumbnail downloader",
    "bulk YouTube thumbnails",
    "YouTube channel thumbnail extractor",
    "Chrome extension",
    "Manifest V3",
    "download YouTube thumbnails ZIP",
    "privacy-first Chrome extension",
  ],
  authors: [{ name: "Gaurav Khatri", url: "https://github.com/gauravkhatriweb" }],
  creator: "Gaurav Khatri",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "ThumbBatch",
    title: "ThumbBatch — Download YouTube Thumbnails in Bulk, Privately",
    description:
      "Scan entire YouTube channels, choose verified resolution & format, and export clean ZIP archives locally in Chrome. Free, MIT open source, zero tracking.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "ThumbBatch — Download YouTube Thumbnails in Bulk, Privately",
    description:
      "Scan full YouTube channels, choose verified thumbnail quality (JPG, PNG, WebP), and package local ZIP archives in Chrome. Free & open source.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "ThumbBatch",
  applicationCategory: "BrowserApplication",
  operatingSystem: "Chrome",
  url: SITE_URL,
  downloadUrl: "https://github.com/gauravkhatriweb/ThumbBatch",
  codeRepository: "https://github.com/gauravkhatriweb/ThumbBatch",
  license: "https://opensource.org/licenses/MIT",
  description:
    "Open-source Manifest V3 Chrome extension for scanning YouTube channels, selecting verified thumbnail resolutions and formats (JPG, PNG, WebP), and downloading local ZIP archives with zero backend or tracking.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  author: {
    "@type": "Person",
    name: "Gaurav Khatri",
    url: "https://github.com/gauravkhatriweb",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased selection:bg-accent/30 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-foreground focus:text-background focus:text-sm focus:font-semibold"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(softwareApplicationJsonLd),
          }}
        />
        {children}
      </body>
    </html>
  );
}
