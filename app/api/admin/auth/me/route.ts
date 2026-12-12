import {NextRequest,NextResponse} from "next/server";
import {verifySession} from "../../../../../lib/admin";
export const runtime="nodejs";
export async function GET(request:NextRequest){const user=await verifySession(request);return NextResponse.json({user},{status:user?200:401,headers:{"Cache-Control":"no-store"}})}
