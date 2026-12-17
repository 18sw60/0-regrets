import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { catalogProducts } from "../../../lib/orders";
export const runtime="nodejs";
export const dynamic="force-dynamic";
import "./collections.css";

const groups = {
  hoodies: { category: "Hoodies", title: "Hoodies in Pakistan", intro: "Explore oversized and relaxed hoodies by 0 Regrets. Compare colours, graphics and fits, then see every angle before you choose a size." },
  trousers: { category: "Trousers", title: "Trousers in Pakistan", intro: "Shop baggy trousers in Pakistan in black and sand. Explore 350 GSM fabric, a relaxed fit and matching hoodies. Sizes S–XL with cash on delivery." },
  jackets: { category: "Jackets", title: "Ferrari Racing Jackets in Pakistan", intro: "Explore the Ferrari racing jacket in white and black. Compare front, back, detail and styled views before choosing your size." },
  tees: { category: "Tees", title: "Graphic T-Shirts in Pakistan", intro: "Shop oversized graphic tees in Pakistan, with front, back and on-body views for every design." },
  tracksuits: { category: "Tracksuits", title: "Tracksuits in Pakistan", intro: "Shop matching Core Tracksuits in black and sand. Each co-ord includes a Core Hoodie and Core Trousers in your selected size for Rs. 4,199." }
} as const;
type Group = keyof typeof groups;
export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params; if(category==="sweatpants") permanentRedirect("/collections/trousers"); const group = groups[category as Group];
  return group ? { title: group.title, description: group.intro, alternates: { canonical: `/collections/${category}` }, openGraph: { title: group.title, description: group.intro } } : {};
}
export default async function Collection({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params; if(category==="sweatpants") permanentRedirect("/collections/trousers"); const group = groups[category as Group]; if (!group) notFound();
  const matches = (await catalogProducts()).filter(p => p.category === group.category&&p.status==="active");
  return <main className="collection">
    <header><Link href="/" className="collection-brand" aria-label="0 Regrets home"><Image src="/brand/inverse.png" alt="" width={44} height={40}/><span>0 REGRETS</span></Link><nav aria-label="Collections"><Link href="/collections/hoodies">Hoodies</Link><Link href="/collections/jackets">Jackets</Link><Link href="/collections/trousers">Trousers</Link><Link href="/collections/tees">T-shirts</Link><Link href="/collections/tracksuits">Tracksuits</Link></nav></header>
    <div className="collection-intro"><p><Link href="/">Home</Link> / {group.category}</p><h1>{group.title}</h1><p>{group.intro}</p><span>{matches.length} pieces</span></div>
    <div className="collection-grid">{matches.map(p => <article key={p.slug}><Link href={`/products/${p.slug}`}><Image style={p.gallery[0].id===7205?{objectFit:"contain",objectPosition:"center",background:"#fff"}:undefined} src={`/images/gallery/${p.gallery[0].id}.jpg`} alt={`${p.name} in ${p.color}, ${p.gallery[0].label.toLowerCase()}`} width={800} height={1000} sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw" /><h2>{p.name}</h2><span className="collection-unisex-tag">Unisex</span><p>{p.color} <span>Rs. {p.price.toLocaleString("en-PK")}</span></p></Link></article>)}</div>
    <section className="collection-note"><h2>Find your fit</h2><p>Open any piece to compare front, back and styled views. Choose a size on its product page before adding it to your bag.</p></section>
  </main>;
}
