import type { MetadataRoute } from "next";
import { catalogProducts } from "../lib/orders";
import { seoSite } from "../lib/seo-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin } = seoSite();
  const staticPaths = [
    "/",
    "/collections/hoodies",
    "/collections/jackets",
    "/collections/trousers",
    "/collections/tees",
    "/collections/tracksuits",
    "/policies",
    "/return-exchange-policy",
  ];
  const pages: MetadataRoute.Sitemap = staticPaths.map(path => ({
    url: new URL(path, origin).toString(),
  }));
  const products: MetadataRoute.Sitemap = (await catalogProducts())
    .filter(product => product.status === "active")
    .map(product => ({
      url: new URL(`/products/${product.slug}`, origin).toString(),
      lastModified: product.updated_at ? new Date(product.updated_at) : undefined,
      images: product.gallery.map(photo => new URL(`/images/gallery/${photo.id}.jpg`, origin).toString()),
    }));
  return [...pages, ...products];
}
