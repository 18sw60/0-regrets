import type { MetadataRoute } from "next";
import { catalogProducts } from "../lib/orders";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return ["", "/collections/hoodies", "/collections/trousers", "/collections/tees", "/collections/jackets", ...catalogProducts().map(p => `/products/${p.slug}`)].map(path => ({ url: base + path, changeFrequency: path.startsWith("/products") ? "monthly" as const : "weekly" as const }));
}
