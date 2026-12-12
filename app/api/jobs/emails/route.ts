import { timingSafeEqual } from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {dispatchOrderEmails} from "../../../../lib/email";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 const secret=process.env.EMAIL_WORKER_SECRET;
 const received=Buffer.from(request.headers.get("authorization")||"");
 const expected=Buffer.from(`Bearer ${secret}`);
 if(!secret||secret.length<32||received.length!==expected.length||!timingSafeEqual(received,expected))return NextResponse.json({error:"Unauthorized"},{status:401});
 try{return NextResponse.json(await dispatchOrderEmails(),{headers:{"Cache-Control":"no-store"}})}catch{return NextResponse.json({error:"Email worker unavailable"},{status:503})}
}
