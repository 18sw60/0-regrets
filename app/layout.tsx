import local from "next/font/local";
import type { Metadata } from "next";
import { headers } from "next/headers";
import SiteFooter from "../components/SiteFooter";
import SiteHeader from "../components/SiteHeader";
import { seoSite } from "../lib/seo-url";
const serif = local({
  src: "../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2",
  variable: "--display",
});
const sans = local({
  src: "../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
});
const baseMetadata: Metadata = {
  metadataBase: new URL(seoSite().origin),
  title: { default: "0 Regrets | Hoodies, Trousers & Streetwear in Pakistan", template: "%s | 0 Regrets" },
  description: "Shop oversized hoodies, graphic tees and relaxed trousers in Pakistan. Explore the 0 Regrets streetwear collection, fits, colours and product details.",
  icons: { icon: "/brand/32.png", apple: "/brand/180.png" },
  openGraph: { type: "website", siteName: "0 Regrets", locale: "en_PK", images: ["/brand/1200.png"] },
};
export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.toLowerCase().split(":")[0];
  const publicHost = new URL(seoSite().origin).hostname;
  const indexable = seoSite().publicSite && host === publicHost;
  return { ...baseMetadata, robots: { index: indexable, follow: indexable } };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={sans.className + " " + serif.variable}><SiteHeader/>{children}<SiteFooter/></body>
    </html>
  );
}
