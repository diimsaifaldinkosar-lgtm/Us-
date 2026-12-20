import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Between Us ♡",
  description: "A little world for two",
  manifest: "/manifest.json"
};
export const viewport: Viewport = { themeColor: "#f6dce7", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}