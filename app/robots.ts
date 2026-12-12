import type { MetadataRoute } from "next";
import { seoSite } from "../lib/seo-url";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const { origin, publicSite } = seoSite();
  if (!publicSite) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/orders/"],
    },
    sitemap: new URL("/sitemap.xml", origin).toString(),
  };
}
