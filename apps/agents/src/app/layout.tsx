import { AuthBootstrap } from "@/components/auth/AuthBootstrap";
import { AgentAuthGate } from "@/components/agent/AgentAuthGate";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Syne } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const body = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const display = Syne({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ZingPay Agent",
  description: "Agent desk — manage assigned users.",
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: "/brand/zingpay-z.svg", type: "image/svg+xml" }],
  },
};

export const instant = false;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070f1a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} h-full`}>
      <body className="min-h-full bg-bg font-sans text-ink antialiased">
        <AuthBootstrap />
        <AgentAuthGate>{children}</AgentAuthGate>
      </body>
    </html>
  );
}
