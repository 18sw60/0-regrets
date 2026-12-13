import {NextRequest,NextResponse} from "next/server";
import {can,verifySession} from "../../../../lib/admin";
import {overview} from "../../../../lib/orders";
export const runtime="nodejs";
export async function GET(request:NextRequest){const user=await verifySession(request);if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});if(!can(user,"orders:view"))return NextResponse.json({error:"Forbidden"},{status:403});const days=Number(new URL(request.url).searchParams.get("days")||30);return NextResponse.json(await overview(days),{headers:{"Cache-Control":"no-store"}})}
