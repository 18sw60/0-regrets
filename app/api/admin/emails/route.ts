import {NextRequest,NextResponse} from "next/server";
import {can,originAllowed,verifySession} from "../../../../lib/admin";
import {dispatchOrderEmails,outbox} from "../../../../lib/email";
export const runtime="nodejs";
export async function GET(request:NextRequest){const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"orders:view"))return NextResponse.json({error:"Forbidden"},{status:403});return NextResponse.json({messages:await outbox()},{headers:{"Cache-Control":"no-store"}})}
export async function POST(request:NextRequest){const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"orders:edit"))return NextResponse.json({error:"Forbidden"},{status:403});if(!originAllowed(request))return NextResponse.json({error:"Invalid request origin"},{status:403});try{return NextResponse.json(await dispatchOrderEmails(20))}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Email processing failed"},{status:503})}}
