"use client";
import Image from "next/image";
import Link from "next/link";
import {usePathname} from "next/navigation";
import "./site-header.css";
export default function SiteHeader(){
 const pathname=usePathname();
 if(!(pathname==="/policies"||pathname==="/return-exchange-policy"||pathname.startsWith("/orders/")))return null;
 return <header className="site-header"><Link href="/" className="site-header-brand" aria-label="0 Regrets home"><Image src="/brand/inverse.png" alt="" width={44} height={40}/><span>0 REGRETS</span></Link><nav aria-label="Shop"><Link href="/collections/hoodies">Hoodies</Link><Link href="/collections/jackets">Jackets</Link><Link href="/collections/trousers">Trousers</Link><Link href="/collections/tees">T-shirts</Link><Link href="/collections/tracksuits">Tracksuits</Link></nav></header>;
}
