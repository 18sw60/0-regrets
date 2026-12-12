import { notFound } from "next/navigation";
import ProductDetail from "../../../components/ProductDetail";
import { catalogProducts } from "../../../lib/orders";
import { seoSite } from "../../../lib/seo-url";
import type {Product} from "../../../data/products";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export function generateStaticParams() {
  return catalogProducts().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item:Product|undefined = catalogProducts().find((p) => p.slug === slug&&p.status==="active");
  if (!item) return { title: "Product" };
  return { title: item.seoTitle||`${item.name} in ${item.color} | ${item.category} in Pakistan`,
    description: item.seoDescription||`${item.description} Shop ${item.name} in ${item.color} for Rs. ${item.price.toLocaleString("en-PK")} at 0 Regrets Pakistan.`,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title: `${item.name} in ${item.color}`, description: item.seoDescription||item.description, images: [`/images/gallery/${item.gallery[0].id}.jpg`] }
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item:Product|undefined = catalogProducts().find((p) => p.slug === slug&&p.status==="active");
  if (!item) notFound();
  const index = catalogProducts().findIndex(p=>p.slug===slug);
  const base = seoSite().origin;
  const schema = { "@context": "https://schema.org", "@type": "Product", name: `${item.name} – ${item.color}`, description: item.description, color:item.color,
    additionalProperty:Object.entries(item.attributes||{}).filter(([key])=>key==="gsm"||key==="fit").map(([key,value])=>({"@type":"PropertyValue",name:key==="gsm"?"Fabric weight":"Fit",value})),
    image: item.gallery.map(photo => `${base}/images/gallery/${photo.id}.jpg`), sku: item.slug, brand: { "@type": "Brand", name: "0 Regrets" },
    offers: { "@type": "Offer", price: item.price, priceCurrency: "PKR", url: `${base}/products/${item.slug}` } };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} /><ProductDetail product={item} index={index} /></>;
}
