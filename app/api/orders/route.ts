import { NextRequest, NextResponse, after } from "next/server";
import {sendPlacedOrderEmails} from "../../../lib/email";
import { createOrder } from "../../../lib/orders";
import {originAllowed} from "../../../lib/admin";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});
 const raw=await request.text();
 if(Buffer.byteLength(raw)>32768)return NextResponse.json({error:"Request too large"},{status:413});
 let body;
 try{body=JSON.parse(raw)}catch{return NextResponse.json({error:"Invalid JSON"},{status:400})}
 if(!body||!Array.isArray(body.lines))return NextResponse.json({error:"Invalid cart"},{status:400});
 const key=request.headers.get("idempotency-key");
 if(!key)return NextResponse.json({error:"Checkout request key is required"},{status:400});
 try { const result=await createOrder(body.lines,body.customer,body.payment,key,body.discountCode); after(()=>sendPlacedOrderEmails(result.id)); return NextResponse.json(result,{status:201,headers:{"Cache-Control":"no-store"}}); }
 catch(error){
 const message=error instanceof Error?error.message:"";
 if(/SQLITE|database|constraint|SQL|ENOENT/i.test(message))return NextResponse.json({error:"Checkout is temporarily unavailable. Please retry with the same cart."},{status:503});
 return NextResponse.json({error:message||"Could not create order"},{status:400});
 }
}
