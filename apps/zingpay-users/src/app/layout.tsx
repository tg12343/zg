import { AuthBootstrap } from "@/components/auth/AuthBootstrap";
import { ServerSync } from "@/components/auth/ServerSync";
import { PwaProviders } from "@/components/pwa/PwaProviders";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Syne } from "next/font/google";
import "./globals.css";

const body = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: true,
});

const display = Syne({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "ZingPay — USDT ↔ INR settlement rails",
  description:
    "Enterprise USDT ↔ INR P2P settlement. Deposit, sell, team commissions, and wallet management — web and Android.",
  applicationName: "ZingPay",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ZingPay",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/brand/zingpay-z.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    shortcut: ["/brand/zingpay-z.svg"],
  },
};

export const instant = false;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#070f1a" },
    { media: "(prefers-color-scheme: dark)", color: "#070f1a" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} h-full`}>
      <body className="min-h-full bg-bg font-sans text-ink antialiased">
        <PwaProviders>
          <AuthBootstrap />
          <ServerSync />
          {children}
        </PwaProviders>
      </body>
    </html>
  );
}
