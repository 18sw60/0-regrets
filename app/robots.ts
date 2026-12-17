import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { seoSite } from "../lib/seo-url";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { origin, publicSite } = seoSite();
  const host = (await headers()).get("host")?.toLowerCase().split(":")[0];
  if (!publicSite || host !== new URL(origin).hostname) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/orders/"],
    },
    sitemap: new URL("/sitemap.xml", origin).toString(),
  };
}
