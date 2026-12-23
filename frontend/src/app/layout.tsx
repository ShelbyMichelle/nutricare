import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/AppProviders";
import { Splash } from "@/components/splash";
import { fraunces, inter } from "@/app/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "OfficialCare · Clinical nutrition care",
  description:
    "OfficialCare: assessments, growth monitoring, Malawian foods and meal plans for health professionals. No patient records are kept.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand/officialcare-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/officialcare-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/brand/officialcare-icon-180.png",
  },
  appleWebApp: {
    capable: true,
    title: "OfficialCare",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1f5a40",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Splash />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
