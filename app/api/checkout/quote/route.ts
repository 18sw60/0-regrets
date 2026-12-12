import {isProductSize} from "../../../../lib/product-sizes";
import {NextRequest,NextResponse} from 'next/server';
import {catalogProducts,storeDatabase,variantPrice} from '../../../../lib/orders';
import {shippingSettings} from '../../../../lib/operations';
import {discountAmount} from '../../../../lib/discounts';
import {originAllowed} from '../../../../lib/admin';
export const runtime='nodejs';
export async function POST(request:NextRequest){if(!originAllowed(request))return NextResponse.json({error:'Invalid request origin'},{status:403});try{const raw=await request.text();if(raw.length>32768)throw Error('Request too large');const b=JSON.parse(raw);if(!Array.isArray(b.lines)||!b.lines.length||b.lines.length>30)throw Error('Invalid cart');let subtotal=0;for(const l of b.lines){const p=catalogProducts().find(p=>p.slug===l?.slug);if(!p||!isProductSize(p.slug,l.size)||!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>20)throw Error('Invalid variant');subtotal+=variantPrice(p.slug,l.size,p.price)*l.quantity}const discount=discountAmount(storeDatabase(),b.discountCode,subtotal),config=shippingSettings(),shipping=subtotal-discount.amount>config.freeAbove?0:config.flatRate;return NextResponse.json({subtotal,discount:discount.amount,shipping,total:subtotal-discount.amount+shipping},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({error:'Unable to apply this code. Check its minimum, expiry and eligible cart.'},{status:400})}}
