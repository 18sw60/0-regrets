import { isProductSize } from "../../../../lib/product-sizes";
import { NextRequest, NextResponse } from "next/server";
import { catalogProducts, storeDatabase, variantPrice } from "../../../../lib/orders";
import { shippingSettings } from "../../../../lib/operations";
import { discountAmount } from "../../../../lib/discounts";
import { originAllowed } from "../../../../lib/admin";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});
 try{
  const raw=await request.text();if(raw.length>32768)throw Error("Request too large");const body=JSON.parse(raw);
  if(!Array.isArray(body.lines)||!body.lines.length||body.lines.length>30)throw Error("Invalid cart");
  const products=await catalogProducts();let subtotal=0;
  for(const line of body.lines){const product=products.find(p=>p.slug===line?.slug);if(!product||!isProductSize(product.slug,line.size)||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>20)throw Error("Invalid variant");subtotal+=await variantPrice(product.slug,line.size,product.price)*line.quantity}
  const discount=await discountAmount(storeDatabase(),body.discountCode,subtotal),config=await shippingSettings(),shipping=subtotal-discount.amount>config.freeAbove?0:config.flatRate;
  return NextResponse.json({subtotal,discount:discount.amount,shipping,total:subtotal-discount.amount+shipping},{headers:{"Cache-Control":"no-store"}})
 }catch{return NextResponse.json({error:"Unable to apply this code. Check its minimum, expiry and eligible cart."},{status:400})}
}
