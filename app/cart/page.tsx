"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import CartDrawer from "../../components/CartDrawer";
import {products} from "../../data/products";
import "../home.css";
export default function CartPage(){
 const router=useRouter();
 const [bag,setBag]=useState<string[]>([]),[ready,setReady]=useState(false);
 useEffect(()=>{try{const data=JSON.parse(localStorage.regrets||"[[],[]]");setBag((data[1]||[]).map((entry:string)=>{const [slug,size]=entry.split(" ");return /^\d+$/.test(slug)?`${products[Number(slug)]?.slug||""} ${size}`:entry}))}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready){let data;try{data=JSON.parse(localStorage.regrets||"[[],[]]")}catch{data=[[],[]]}data[1]=bag;localStorage.regrets=JSON.stringify(data)}},[bag,ready]);
 return <div className="store">{ready&&<CartDrawer open onClose={()=>router.push('/#shop')} bag={bag} setBag={setBag} products={products} fullPage/>}</div>;
}
