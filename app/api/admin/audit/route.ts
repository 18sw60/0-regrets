import {NextRequest,NextResponse} from "next/server";
import {can,verifySession} from "../../../../lib/admin";
import {auditEvents} from "../../../../lib/orders";
export const runtime="nodejs";
export async function GET(request:NextRequest){const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"audit:view"))return NextResponse.json({error:"Forbidden"},{status:403});return NextResponse.json({events:await auditEvents()},{headers:{"Cache-Control":"no-store"}})}
