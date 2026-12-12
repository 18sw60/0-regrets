"use client";

import Image from "next/image";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState,type Dispatch,type SetStateAction} from "react";
import {ArrowRight,Check,Minus,Plus,X} from "lucide-react";
import type {Product} from "../data/products";
import "./cart-drawer.css";

type Shipping={flatRate:number;freeAbove:number};
type Props={open:boolean;onClose:()=>void;bag:string[];setBag:Dispatch<SetStateAction<string[]>>;products:Product[];fullPage?:boolean};
const money=(value:number)=>`Rs. ${value.toLocaleString("en-PK")}`;

export default function CartDrawer({open,onClose,bag,setBag,products,fullPage=false}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [catalog,setCatalog]=useState<Product[]>(products);
  const [shipping,setShipping]=useState<Shipping|null>(null);
  const [variantPrices,setVariantPrices]=useState<Record<string,number|null>>({});
  const [stock,setStock]=useState<Record<string,number>>({});

  useEffect(()=>{setCatalog(products)},[products]);
  useEffect(()=>{
    if(!open)return;
    const node=dialog.current;
    if(node&&!node.open)node.showModal();
    fetch("/api/products").then(r=>r.ok?r.json():Promise.reject()).then((rows:Product[])=>setCatalog(rows)).catch(()=>{});
    fetch("/api/store/settings").then(r=>r.ok?r.json():Promise.reject()).then((value:Shipping)=>setShipping(value)).catch(()=>setShipping(null));
    fetch("/api/inventory").then(r=>r.ok?r.json():Promise.reject()).then((rows:{slug:string;size:string;stock:number;variant_price:number|null}[])=>{
      setVariantPrices(Object.fromEntries(rows.map(row=>[`${row.slug} ${row.size}`,row.variant_price])));
      setStock(Object.fromEntries(rows.map(row=>[`${row.slug} ${row.size}`,row.stock])));
    }).catch(()=>{});
  },[open]);
  useEffect(()=>{if(!open&&dialog.current?.open)dialog.current.close()},[open]);

  const lines=useMemo(()=>{
    const counts=new Map<string,number>();
    bag.forEach(key=>counts.set(key,(counts.get(key)||0)+1));
    return [...counts].map(([key,quantity])=>{
      const [slug,size]=key.split(" ");
      const product=catalog.find(p=>p.slug===slug)||products.find(p=>p.slug===slug);
      return product?{key,size,quantity,product,price:variantPrices[key]??product.price}:null;
    }).filter((line):line is NonNullable<typeof line>=>line!==null);
  },[bag,catalog,products,variantPrices]);
  const subtotal=lines.reduce((sum,line)=>sum+line.price*line.quantity,0);
  const remaining=shipping?Math.max(0,shipping.freeAbove+1-subtotal):0;
  const progress=shipping?Math.min(100,subtotal/(shipping.freeAbove+1)*100):0;
  const count=bag.length;

  function change(key:string,amount:number){
    setBag(previous=>{
      const current=previous.filter(item=>item===key).length;
      if(amount>0){if(current>=20||(stock[key]!==undefined&&current>=stock[key]))return previous;return [...previous,key]}
      if(current<=1)return previous.filter(item=>item!==key);
      const index=previous.lastIndexOf(key);
      return previous.filter((_,i)=>i!==index);
    });
  }

  return <dialog ref={dialog} className={`cart-drawer${fullPage?" cart-full-page":""}`} aria-label="Your cart" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className="cart-drawer-shell">
      <header className="cart-drawer-heading"><div><span className="cart-drawer-kicker">YOUR LINEUP</span><h2>Cart <sup>{count}</sup></h2></div><button type="button" className="cart-drawer-close" onClick={onClose} aria-label="Close cart"><X aria-hidden="true"/></button></header>
      <div className="cart-drawer-scroll">
        <div className="cart-shipping" role="status">
          {shipping? <><p className="cart-shipping-message">{remaining===0?<><Check aria-hidden="true"/>You are eligible for free shipping.</>:<>Add <strong>{money(remaining)}</strong> more for free shipping.</>}</p><div className="cart-shipping-track" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress toward free shipping"><span style={{width:`${progress}%`}}/></div><small>Free shipping above {money(shipping.freeAbove)} after discounts.</small></>:<p>Checking shipping offer…</p>}
        </div>
        {lines.length?<ul className="cart-drawer-items">{lines.map(({key,size,quantity,product,price})=><li key={key} className="cart-drawer-item"><Link href={`/products/${product.slug}`} onClick={onClose} className="cart-drawer-image"><Image src={`/images/gallery/${product.gallery[0].id}.jpg`} alt={`${product.name} in ${product.color}`} width={120} height={150} sizes="96px"/></Link><div className="cart-drawer-detail"><Link href={`/products/${product.slug}`} onClick={onClose} className="cart-drawer-name">{product.name}</Link><span>{product.color} / {size}</span><strong>{money(price*quantity)}</strong><button type="button" className="cart-remove" onClick={()=>setBag(previous=>previous.filter(item=>item!==key))}>Remove</button></div><div className="cart-drawer-quantity" aria-label={`Quantity for ${product.name}, size ${size}`}><button type="button" onClick={()=>change(key,-1)} aria-label={`Decrease ${product.name} quantity`}><Minus size={16} aria-hidden="true"/></button><span>{quantity}</span><button type="button" disabled={quantity>=20||(stock[key]!==undefined&&quantity>=stock[key])} onClick={()=>change(key,1)} aria-label={`Increase ${product.name} quantity`}><Plus size={16} aria-hidden="true"/></button></div></li>)}</ul>:<div className="cart-drawer-empty"><p>Your cart is empty.</p><Link href="/#shop" onClick={onClose}>Explore the collection <ArrowRight aria-hidden="true"/></Link></div>}
      </div>
      <div className="cart-drawer-footer"><div className="cart-drawer-total"><span>Subtotal</span><strong>{money(subtotal)} PKR</strong></div><p>Shipping and discounts are calculated at checkout.</p><div className="cart-drawer-actions"><Link href="/checkout" className={`cart-checkout${count?"":" cart-checkout-disabled"}`} aria-disabled={!count} tabIndex={count?0:-1} onClick={e=>{if(!count)e.preventDefault()}}>Checkout</Link><Link href={fullPage?"/#shop":"/cart"} className="cart-view">{fullPage?"Keep shopping":"View cart"}</Link></div></div>
    </div>
  </dialog>;
}
