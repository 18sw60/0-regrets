"use client";
import Image from "next/image";
import Link from "next/link";
import {usePathname} from "next/navigation";
import "./site-footer.css";
export default function SiteFooter(){
 const pathname=usePathname();
 if(pathname.startsWith("/admin")||pathname==="/design")return null;
 return <footer className="site-footer"><div className="site-footer-inner"><div className="site-footer-brand"><Link href="/" aria-label="0 Regrets home"><Image src="/brand/inverse.png" alt="" width={62} height={56}/><span>0 REGRETS</span></Link><p>Wear what defines you. Live with 0 Regrets.</p></div><nav aria-label="Footer"><div><strong>Shop</strong><Link href="/collections/hoodies">Hoodies</Link><Link href="/collections/jackets">Jackets</Link><Link href="/collections/trousers">Trousers</Link><Link href="/collections/tees">T-shirts</Link><Link href="/collections/tracksuits">Tracksuits</Link></div><div><strong>Help</strong><Link href="/policies">Shipping & payment</Link><Link href="/return-exchange-policy">Returns & exchanges</Link><Link href="/cart">View cart</Link></div><div><strong>Contact</strong><a href="mailto:hello@0-regrets.com">Email us</a><a href="https://wa.me/923282244004">WhatsApp</a></div></nav></div><div className="site-footer-bottom"><span>© {new Date().getFullYear()} 0 Regrets</span><Link href="/">Back to top ↑</Link></div></footer>;
}
