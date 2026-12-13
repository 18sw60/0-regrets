import { NextResponse } from "next/server";
import { inventory } from "../../../lib/orders";
export const runtime="nodejs";
export async function GET(){const rows=await inventory() as {slug:string;size:string;stock:number;variant_price:number|null;variant_active:number}[];return NextResponse.json(rows.map(row=>({...row,stock:row.variant_active?row.stock:0})),{headers:{"Cache-Control":"no-store"}})}
