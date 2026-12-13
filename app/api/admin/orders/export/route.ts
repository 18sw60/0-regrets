import {NextRequest,NextResponse} from "next/server";
import {can,verifySession} from "../../../../../lib/admin";
import {searchOrders} from "../../../../../lib/orders";
export const runtime="nodejs";
const cell=(value:unknown)=>`"${String(value??"").replaceAll('"','""')}"`;
export async function GET(request:NextRequest){
 const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"orders:view"))return NextResponse.json({error:"Forbidden"},{status:403});
 const params=request.nextUrl.searchParams,input={q:params.get("q")||"",status:params.get("status")||undefined,payment:params.get("payment")||undefined,fulfillment:params.get("fulfillment")||undefined};
 const header=["Order","Date","Customer","Email","Phone","Address","City","Payment method","Payment status","Fulfillment status","Order status","Items","Subtotal PKR","Shipping PKR","Total PKR"];
 const rows:string[]=[header.map(cell).join(",")];let page=1;
 while(true){const result=await searchOrders({...input,page,limit:100});for(const order of result.rows as {id:string;created_at:string;customer:string;items:string;payment:string;payment_status:string;fulfillment_status:string;status:string;subtotal:number;shipping:number;total:number}[]){let c:{name?:string;email?:string;phone?:string;address?:string;city?:string;postalCode?:string}={};let items:{name?:string;slug?:string;size?:string;quantity?:number;price?:number}[]=[];try{c=JSON.parse(order.customer)}catch{}try{items=JSON.parse(order.items)}catch{}const itemSummary=items.map(i=>`${i.name||i.slug} / ${i.size} x ${i.quantity} @ ${i.price}`).join(" | ");rows.push([order.id,order.created_at,c.name,c.email,c.phone,c.address,c.city,order.payment,order.payment_status,order.fulfillment_status,order.status,itemSummary,order.subtotal,order.shipping,order.total].map(cell).join(","))}if(page>=result.pages)break;page++}
 return new NextResponse("\uFEFF"+rows.join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=0-regrets-orders.csv","Cache-Control":"no-store"}});
}
