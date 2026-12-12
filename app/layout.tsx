import local from "next/font/local";
import type { Metadata } from "next";
import SiteFooter from "../components/SiteFooter";
import SiteHeader from "../components/SiteHeader";
const serif = local({
  src: "../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2",
  variable: "--display",
});
const sans = local({
  src: "../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
});
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "0 Regrets | Hoodies, Trousers & Streetwear in Pakistan", template: "%s | 0 Regrets" },
  description: "Shop oversized hoodies, graphic tees and relaxed trousers in Pakistan. Explore the 0 Regrets streetwear collection, fits, colours and product details.",
  robots: { index: true, follow: true },
  icons: { icon: "/brand/32.png", apple: "/brand/180.png" },
  openGraph: { type: "website", siteName: "0 Regrets", locale: "en_PK", images: ["/brand/1200.png"] },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={sans.className + " " + serif.variable}><SiteHeader/>{children}<SiteFooter/></body>
    </html>
  );
}
